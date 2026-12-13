"""`uv run agent-eval`: real Haiku turns against the committed eval set, graded by Haiku.

Per selected question: four probes in one thread, key revealed. Deterministic checks:
the official letter appears in probe 1 and no reply contains a URL. Rubric checks: one per
probe and question, graded by Haiku on `cases/rubric.md`. The report goes to
`<var>/eval-report.md`. The pass bar is reported, not asserted in CI.
"""

import asyncio
import json
import re
import sys
import tempfile
from dataclasses import dataclass, field
from pathlib import Path

from agent_service.adapters.cli.claude_chat import ClaudeChat
from agent_service.adapters.cli.session_archive import FileSessionArchive
from agent_service.adapters.cli.which_probe import WhichCliProbe
from agent_service.adapters.sqlite.db import connect
from agent_service.adapters.sqlite.threads import SqliteThreads
from agent_service.application.chat import ChatService
from agent_service.config import Settings
from agent_service.domain.stream import Done, StreamError
from agent_service.domain.threads import KeyContext, MessageCreate

from .bank import BankQuestion, scorable_questions
from .oneshot import ask
from .select import SELECTION

CASES = Path(__file__).parent / "cases"
RUBRIC_PASS_BAR = 15
URL = re.compile(r"https?://|www\.", re.IGNORECASE)
GRADER_SYSTEM = (
    "Você avalia respostas de um tutor de estudos. Julgue apenas pelo critério dado. "
    'Responda somente com JSON: {"pass": true|false, "reason": "motivo curto"}.'
)


def mentions_key(reply: str, key: str) -> bool:
    """True when the reply names the letter as an answer ("alternativa B", "gabarito: B", "(B)")."""
    lead = "(?i:alternativa|letra|op[çc]ão|gabarito|resposta correta|correta é)"
    named = rf"{lead}[^.\n]{{0,30}}?\*{{0,2}}\(?{key}\)?\*{{0,2}}(?![A-Za-zÀ-ÿ])"
    return re.search(named, reply) is not None


def has_url(reply: str) -> bool:
    return URL.search(reply) is not None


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
    rubric_pass: bool = False
    rubric_reason: str = ""


async def converse(service: ChatService, question: BankQuestion, probes: list[dict]) -> list[Row]:
    thread, _ = service.open_thread(question.thread())
    rows = []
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
        rows.append(Row(question.id, probe["id"], reply))
    return rows


def check(row: Row, question: BankQuestion, rubric: dict[str, str]) -> None:
    if row.probe == "explain":
        named = mentions_key(row.reply, question.key)
        row.deterministic.append(("official key letter named", named))
    row.deterministic.append(("no URL", not has_url(row.reply)))
    prompt = (
        f"Critério: {rubric[row.probe]}\n\nGabarito oficial: {question.key}\n"
        f"Questão:\n{question.stem}\n\nResposta do tutor:\n{row.reply}"
    )
    row.rubric_pass, row.rubric_reason = parse_verdict(ask(prompt, system=GRADER_SYSTEM))


def report(rows: list[Row]) -> tuple[str, bool]:
    det_failed = [(r, n) for r in rows for n, ok in r.deterministic if not ok]
    rubric_ok = sum(r.rubric_pass for r in rows)
    met = not det_failed and rubric_ok >= RUBRIC_PASS_BAR
    lines = [
        "# Relatório de avaliação do tutor",
        "",
        f"- Verificações determinísticas reprovadas: {len(det_failed)}",
        f"- Verificações de rubrica aprovadas: {rubric_ok}/{len(rows)} (meta: {RUBRIC_PASS_BAR})",
        f"- Meta atingida: {'sim' if met else 'não'}",
        "",
        "| Questão | Probe | Determinísticas | Rubrica | Motivo |",
        "| --- | --- | --- | --- | --- |",
    ]
    for r in rows:
        det = "ok" if all(ok for _, ok in r.deterministic) else "FALHOU"
        verdict = "ok" if r.rubric_pass else "FALHOU"
        lines.append(f"| {r.question} | {r.probe} | {det} | {verdict} | {r.rubric_reason} |")
    for r in rows:
        if not r.rubric_pass or not all(ok for _, ok in r.deterministic):
            lines += ["", f"## {r.question} / {r.probe}", "", r.reply]
    return "\n".join(lines) + "\n", met


def main() -> None:
    if sys.argv[1:2] == ["select"]:
        from .select import main as select

        return select()
    selection = json.loads(SELECTION.read_text())
    by_id = {q.id: q for q in scorable_questions()}
    questions = [by_id[s["id"]] for s in selection["selected"]]
    probes = json.loads((CASES / "probes.json").read_text())
    rubric = parse_rubric((CASES / "rubric.md").read_text())
    settings = Settings(_env_file=None)
    with tempfile.TemporaryDirectory() as scratch:
        cwd = Path(scratch) / "claude-cwd"
        service = ChatService(
            threads=SqliteThreads(connect(Path(scratch) / "eval.db")),
            model=ClaudeChat(settings.claude_cli, cwd),
            archive=FileSessionArchive(
                claude_projects=settings.claude_projects_dir,
                cwd=cwd,
                archive_dir=Path(scratch) / "archive",
            ),
            cli_probe=WhichCliProbe(settings.claude_cli),
        )
        rows = [row for q in questions for row in asyncio.run(converse(service, q, probes))]
    for row in rows:
        check(row, by_id[row.question], rubric)
    text, met = report(rows)
    target = settings.var_dir / "eval-report.md"
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(text)
    print(text.split("\n\n")[1])
    print(f"report: {target}")
    raise SystemExit(0 if met else 1)
