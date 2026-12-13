"""One-off blind pass that picks the eval questions.

Haiku answers every scorable question once without seeing the key. The questions it gets wrong
are the hardest cases (up to 3); the typical case is a question it gets right at the median
position. Run: `uv run agent-eval select`. The result is committed as `cases/selection.json`.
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
HARD_SLOTS = 3


def blind_answer(question: BankQuestion) -> str | None:
    reply = ask(question_block(question.thread()), system=SYSTEM)
    match = re.search(r"\b([A-E])\b", reply)
    return match.group(1) if match else None


def choose(results: list[dict]) -> list[dict]:
    """Pure: wrong answers first (hardest), then fill to 3 evenly, then the typical case."""
    ordered = sorted(results, key=lambda r: r["id"])
    wrong = [r for r in ordered if not r["correct"]]
    right = [r for r in ordered if r["correct"]]
    hard = wrong[:HARD_SLOTS]
    if len(hard) < HARD_SLOTS and right:
        step = max(len(right) // (HARD_SLOTS - len(hard) + 1), 1)
        hard += right[step::step][: HARD_SLOTS - len(hard)]
    taken = {r["id"] for r in hard}
    pool = [r for r in right if r["id"] not in taken]
    pool = pool or [r for r in ordered if r["id"] not in taken]
    picked = [{"id": r["id"], "role": "hard"} for r in hard]
    if pool:
        picked.append({"id": pool[len(pool) // 2]["id"], "role": "typical"})
    return picked


def main() -> None:
    questions = scorable_questions()
    with ThreadPoolExecutor(max_workers=4) as pool:
        answers = list(pool.map(blind_answer, questions))
    results = [
        {"id": q.id, "key": q.key, "answer": a, "correct": a == q.key}
        for q, a in zip(questions, answers, strict=True)
    ]
    selection = {
        "model": DEFAULT_POLICY.model,
        "date": datetime.now(UTC).date().isoformat(),
        "attempts_per_question": 1,
        "correct": sum(r["correct"] for r in results),
        "total": len(results),
        "selected": choose(results),
        "results": results,
    }
    SELECTION.write_text(json.dumps(selection, indent=2, ensure_ascii=False) + "\n")
    print(f"{selection['correct']}/{selection['total']} correct; wrote {SELECTION}")
