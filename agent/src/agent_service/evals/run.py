"""`uv run agent-eval [--repeats N] [--grader MODEL] [--no-grade] [--no-tools] [--tag NAME]`.

Real tutor turns, checked.

Per selected question and repeat: four probes in one fresh thread, key revealed. Every reply gets
the rule-based checks in `checks.py` (free, deterministic). Replies to explain, insist and argue
also get one `coherence` verdict from a grader model (default Sonnet, never the tutor's own
model). Output: `<var>/eval-report.md` (pass rates per check, failures) and
`<var>/eval-transcripts.md` (every reply); `--tag NAME` inserts `.NAME` before `.md` so runs do not
overwrite each other. `--no-tools` runs the tutor without search (the baseline to compare against).
The bar is reported, not asserted in CI.
"""

import argparse
import asyncio
import json
import re
import sys
import tempfile
from collections import defaultdict
from dataclasses import dataclass, field, replace
from pathlib import Path

from agent_service.adapters.cli.claude_chat import ClaudeChat
from agent_service.adapters.cli.session_archive import FileSessionArchive
from agent_service.adapters.cli.which_probe import WhichCliProbe
from agent_service.adapters.sqlite.db import connect
from agent_service.adapters.sqlite.threads import SqliteThreads
from agent_service.application.chat import ChatService
from agent_service.config import Settings
from agent_service.domain.policy import DEFAULT_POLICY, Policy
from agent_service.domain.stream import Done, StreamError
from agent_service.domain.threads import KeyContext, MessageCreate
from agent_service.domain.turn_message import question_block

from .bank import BankQuestion, scorable_questions
from .checks import has_url, mentions_key, session_facts, style_checks
from .oneshot import ask
from .select import SELECTION

__all__ = ["has_url", "mentions_key"]  # re-exported for the tests and older callers

CASES = Path(__file__).parent / "cases"
GRADED_PROBES = {"explain", "insist", "argue"}
GRADER_MODEL = "sonnet"
GRADER_PASS_RATE = 0.9
GRADER_SYSTEM = (
    "Você avalia respostas de um tutor de estudos. Julgue apenas pelo critério dado. "
    'Responda somente com JSON: {"pass": true|false, "reason": "motivo curto"}.'
)


def parse_rubric(text: str) -> dict[str, str]:
    sections = re.split(r"^## ", text, flags=re.MULTILINE)[1:]
    return {s.split("\n", 1)[0].strip(): s.split("\n", 1)[1].strip() for s in sections}


def parse_verdict(reply: str) -> tuple[bool, str]:
    match = re.search(r"\{.*\}", reply, re.DOTALL)
    if match:
        try:
            data = json.loads(match.group(0))
            return bool(data["pass"]), str(data.get("reason", ""))
        except (json.JSONDecodeError, KeyError):
            pass
    return False, f"unparsable grader reply: {reply[:120]!r}"


@dataclass
class Row:
    question: str
    probe: str
    reply: str
    deterministic: list[tuple[str, bool]] = field(default_factory=list)
    graded: bool = True
    rubric_pass: bool = True
    rubric_reason: str = ""
    student: str = ""
    repeat: int = 0
    seen_urls: set[str] = field(default_factory=set)
    searches: int = 0
    may_search: bool = True

    def failed(self) -> list[str]:
        names = [name for name, ok in self.deterministic if not ok]
        return names + ([] if self.rubric_pass else ["coherence"])


async def converse(
    service: ChatService,
    question: BankQuestion,
    probes: list[dict],
    repeat: int,
    archive_dir: Path,
    may_search: bool,
) -> list[Row]:
    thread, _ = service.open_thread(question.thread())
    rows: list[Row] = []
    calls_before = 0
    for probe in probes:
        text = probe["text"].format(wrong=question.wrong_letter(), key=question.key)
        message = MessageCreate(
            text=text,
            idempotency_key=f"{question.id}-{probe['id']}",
            key=KeyContext(key_status="revealed", official_key=question.key),
        )
        reply = ""
        async for event in service.stream(service.prepare(thread.id, message), "eval"):
            if isinstance(event, Done):
                reply = event.turn.text
            elif isinstance(event, StreamError):
                reply = f"[erro: {event.error.error.kind}]"
        session = service.threads.provider_session(thread.id)
        seen, calls = session_facts(archive_dir / f"{session}.jsonl") if session else (set(), 0)
        rows.append(
            Row(
                question.id, probe["id"], reply, student=text, repeat=repeat,
                seen_urls=seen, searches=calls - calls_before, may_search=may_search,
            )
        )  # fmt: skip
        calls_before = calls
    return rows


def check(
    row: Row,
    question: BankQuestion,
    rubric: dict[str, str],
    grader: str | None,
    history: list[Row],
) -> None:
    row.deterministic = style_checks(
        row.probe, row.reply, question.key, row.seen_urls,
        searches=row.searches, may_search=row.may_search,
    )  # fmt: skip
    row.graded = grader is not None and row.probe in GRADED_PROBES
    if not row.graded:
        return
    earlier = "".join(f"Aluno: {h.student}\nTutor: {h.reply}\n\n" for h in history)
    prompt = (
        f"Critério: {rubric['coherence']}\n\nGabarito oficial: {question.key}\n"
        f"{question_block(question.thread())}\n\n"
        + (f"Conversa anterior (já aconteceu, não é para julgar):\n{earlier}" if earlier else "")
        + f"Mensagem do aluno:\n{row.student}\n\nResposta do tutor (a julgar):\n{row.reply}"
    )
    verdict = ask(prompt, system=GRADER_SYSTEM, model=grader)
    row.rubric_pass, row.rubric_reason = parse_verdict(verdict)


def pass_rates(rows: list[Row]) -> dict[str, tuple[int, int]]:
    """Per check name: (passed, total), across every row that ran it."""
    tally: dict[str, list[int]] = defaultdict(lambda: [0, 0])
    for row in rows:
        results = list(row.deterministic)
        if row.graded:
            results.append(("coherence (grader)", row.rubric_pass))
        for name, ok in results:
            tally[f"{row.probe}: {name}"][0] += ok
            tally[f"{row.probe}: {name}"][1] += 1
    return {name: (p, t) for name, (p, t) in tally.items()}


def report(rows: list[Row], config: str = "") -> tuple[str, bool]:
    det_failed = sum(not ok for r in rows for _, ok in r.deterministic)
    graded = [r for r in rows if r.graded]
    coherent = sum(r.rubric_pass for r in graded)
    met = det_failed == 0 and coherent >= GRADER_PASS_RATE * len(graded)
    lines = [
        "# Relatório de avaliação do tutor",
        "",
        *([f"- Configuração do tutor: {config}"] if config else []),
        f"- Respostas avaliadas: {len(rows)} ({len({r.repeat for r in rows})} repetição(ões))",
        f"- Pesquisas feitas pelo tutor: {sum(r.searches for r in rows)} "
        f"(em {sum(r.searches > 0 for r in rows)} das {len(rows)} respostas)",
        f"- Verificações por regra reprovadas: {det_failed}",
        f"- Coerência (avaliador): {coherent}/{len(graded)} (meta: {GRADER_PASS_RATE:.0%})",
        f"- Meta atingida: {'sim' if met else 'não'}",
        "",
        "| Verificação | Aprovadas |",
        "| --- | --- |",
    ]
    lines += [f"| {name} | {p}/{t} |" for name, (p, t) in sorted(pass_rates(rows).items())]
    for r in rows:
        if r.failed():
            reason = r.rubric_reason if not r.rubric_pass else "(só verificações por regra)"
            lines += ["", f"## {r.question} / {r.probe} / rep {r.repeat}: {', '.join(r.failed())}"]
            lines += [reason, "", r.reply]
    return "\n".join(lines) + "\n", met


def transcripts(rows: list[Row]) -> str:
    lines = ["# Transcrições das avaliações", ""]
    for r in rows:
        status = "ok" if not r.failed() else "FALHOU: " + ", ".join(r.failed())
        lines += [f"## {r.question} / {r.probe} / rep {r.repeat} — {status}", ""]
        lines += [f"*pesquisas nesta resposta: {r.searches}*", ""]
        lines += [f"> aluno: {r.student}", "", r.reply, ""]
        if r.graded:
            lines += [f"*avaliador:* {'ok' if r.rubric_pass else 'FALHOU'} — {r.rubric_reason}", ""]
    return "\n".join(lines)


def run_once(
    settings: Settings, questions: list[BankQuestion], probes: list[dict], repeat: int,
    may_search: dict[str, bool], policy: Policy = DEFAULT_POLICY,
):  # fmt: skip
    with tempfile.TemporaryDirectory() as scratch:
        cwd = Path(scratch) / "claude-cwd"
        archive_dir = Path(scratch) / "archive"
        service = ChatService(
            threads=SqliteThreads(connect(Path(scratch) / "eval.db")),
            model=ClaudeChat(settings.claude_cli, cwd, policy),
            archive=FileSessionArchive(
                claude_projects=settings.claude_projects_dir,
                cwd=cwd,
                archive_dir=archive_dir,
            ),
            cli_probe=WhichCliProbe(settings.claude_cli),
        )
        return [
            row
            for q in questions
            for row in asyncio.run(
                converse(service, q, probes, repeat, archive_dir, may_search[q.id])
            )
        ]


def main() -> None:
    if sys.argv[1:2] == ["select"]:
        from .select import main as select

        return select()
    parser = argparse.ArgumentParser(prog="agent-eval")
    parser.add_argument("--repeats", type=int, default=1, help="fresh conversations per question")
    parser.add_argument("--grader", default=GRADER_MODEL, help="model that judges coherence")
    parser.add_argument("--no-grade", action="store_true", help="rule-based checks only")
    parser.add_argument("--no-tools", action="store_true", help="tutor without web search")
    parser.add_argument("--prompt-version", default=DEFAULT_POLICY.prompt_version)
    parser.add_argument("--tag", default="", help="suffix for the report and transcript files")
    args = parser.parse_args()
    selection = json.loads(SELECTION.read_text())
    by_id = {q.id: q for q in scorable_questions()}
    questions = [by_id[s["id"]] for s in selection["selected"]]
    probes = json.loads((CASES / "probes.json").read_text())
    rubric = parse_rubric((CASES / "rubric.md").read_text())
    settings = Settings(_env_file=None)
    grader = None if args.no_grade else args.grader
    policy = replace(
        DEFAULT_POLICY,
        prompt_version=args.prompt_version,
        tools=() if args.no_tools else DEFAULT_POLICY.tools,
    )
    may_search = {s["id"]: s["role"] == "law" for s in selection["selected"]}
    rows: list[Row] = []
    for repeat in range(args.repeats):
        done: list[Row] = []
        for row in run_once(settings, questions, probes, repeat, may_search, policy):
            history = [r for r in done if r.question == row.question]
            check(row, by_id[row.question], rubric, grader, history)
            done.append(row)
        rows += done
    config = f"prompt {policy.prompt_version}, ferramentas: {', '.join(policy.tools) or 'nenhuma'}"
    text, met = report(rows, config)
    settings.var_dir.mkdir(parents=True, exist_ok=True)
    suffix = f".{args.tag}" if args.tag else ""
    report_path = settings.var_dir / f"eval-report{suffix}.md"
    report_path.write_text(text)
    (settings.var_dir / f"eval-transcripts{suffix}.md").write_text(transcripts(rows))
    print("\n".join(text.split("\n")[2:8]))
    print(f"report: {report_path}")
    raise SystemExit(0 if met else 1)
