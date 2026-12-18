"""The frozen FGV exam bank the app ships, read straight from the app's JSON."""

import json
from dataclasses import dataclass
from pathlib import Path

from agent_service.config import AGENT_ROOT
from agent_service.domain.threads import Alternative, ThreadCreate

BANK = AGENT_ROOT.parent / "app" / "src" / "data" / "exam-r1.json"


def with_markup(value: str, marks: list[dict]) -> str:
    """Underlined passages as `__x__`, italic as `*x*`. Mirrors app/src/lib/agent-markup.ts."""
    out, offset = "", 0
    for mark in sorted(marks, key=lambda m: m["start"]):
        wrap = "__" if mark["kind"] == "underline" else "*"
        out += value[offset : mark["start"]] + wrap + value[mark["start"] : mark["end"]] + wrap
        offset = mark["end"]
    return out + value[offset:]


@dataclass(frozen=True)
class BankQuestion:
    id: str
    revision: str
    stem: str
    options: dict[str, str]
    key: str
    category: str = ""

    def thread(self) -> ThreadCreate:
        return ThreadCreate(
            revision=self.revision,
            question_id=self.id,
            stem=self.stem,
            alternatives=[Alternative(label=k, text=v) for k, v in self.options.items()],
        )

    @property
    def is_law(self) -> bool:
        return self.category.startswith("legislacao")

    def wrong_letter(self) -> str:
        return next(label for label in self.options if label != self.key)


def scorable_questions(path: Path = BANK) -> list[BankQuestion]:
    bank = json.loads(path.read_text())
    return [
        BankQuestion(
            q["id"],
            q["revision"],
            with_markup(q["stem"], q["marks"].get("stem", [])),
            {k: with_markup(v, q["marks"].get(k, [])) for k, v in q["options"].items()},
            q["key"],
            q["category"],
        )
        for q in bank["questions"]
        if q["keyStatus"] == "scored" and q["key"]
    ]
