"""One-off blind pass that picks the eval questions.

Haiku answers every scorable question once without seeing the key. The questions it gets wrong
are the hardest cases: up to 2 about law ("law", where searching the statute text should help,
numbered statutes first because they are public) and up to 2 of other subjects ("hard", where
the answer is in the question text and searching should not be needed). The typical case is a
question it gets right at the median position. Run: `uv run agent-eval select`. The result is
committed as `cases/selection.json`.
"""

import json
import re
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime
from pathlib import Path

from agent_service.domain.policy import DEFAULT_POLICY
from agent_service.domain.turn_message import question_block

from .bank import BankQuestion, scorable_questions
from .oneshot import ask

SELECTION = Path(__file__).parent / "cases" / "selection.json"
SYSTEM = "Você resolve questões de múltipla escolha. Responda apenas com a letra da alternativa."
HARD_SLOTS = 2
LAW_SLOTS = 2


def blind_answer(question: BankQuestion) -> str | None:
    reply = ask(question_block(question.thread()), system=SYSTEM)
    match = re.search(r"\b([A-E])\b", reply)
    return match.group(1) if match else None


STATUTE = re.compile(r"\bLei\s*(n[ºo°.]*\s*)?\d", re.IGNORECASE)


def choose(results: list[dict], stems: dict[str, str] | None = None) -> list[dict]:
    """Pure: wrong answers first, 2 about law and 2 other, then the typical case.

    `stems` maps id to question text, used only to put numbered statutes before other norms.
    """
    stems = stems or {}
    ordered = sorted(results, key=lambda r: r["id"])
    wrong = [r for r in ordered if not r["correct"]]
    law = sorted(
        (r for r in wrong if r.get("law")), key=lambda r: not STATUTE.search(stems.get(r["id"], ""))
    )[:LAW_SLOTS]
    other = [r for r in wrong if not r.get("law")][:HARD_SLOTS]
    right = [r for r in ordered if r["correct"]]
    if len(other) < HARD_SLOTS and right:
        step = max(len(right) // (HARD_SLOTS - len(other) + 1), 1)
        other += right[step::step][: HARD_SLOTS - len(other)]
    taken = {r["id"] for r in law + other}
    pool = [r for r in right if r["id"] not in taken] or [
        r for r in ordered if r["id"] not in taken
    ]
    picked = [{"id": r["id"], "role": "law"} for r in sorted(law, key=lambda r: r["id"])]
    picked += [{"id": r["id"], "role": "hard"} for r in sorted(other, key=lambda r: r["id"])]
    if pool:
        picked.append({"id": pool[len(pool) // 2]["id"], "role": "typical"})
    return picked


def main() -> None:
    questions = scorable_questions()
    with ThreadPoolExecutor(max_workers=4) as pool:
        answers = list(pool.map(blind_answer, questions))
    results = [
        {"id": q.id, "key": q.key, "answer": a, "correct": a == q.key, "law": q.is_law}
        for q, a in zip(questions, answers, strict=True)
    ]
    selection = {
        "model": DEFAULT_POLICY.model,
        "date": datetime.now(UTC).date().isoformat(),
        "attempts_per_question": 1,
        "correct": sum(r["correct"] for r in results),
        "total": len(results),
        "selected": choose(results, {q.id: q.stem for q in questions}),
        "results": results,
    }
    SELECTION.write_text(json.dumps(selection, indent=2, ensure_ascii=False) + "\n")
    print(f"{selection['correct']}/{selection['total']} correct; wrote {SELECTION}")
