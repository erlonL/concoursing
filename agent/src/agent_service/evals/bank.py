"""The frozen FGV exam bank the app ships, read straight from the app's JSON."""

import json
from dataclasses import dataclass
from pathlib import Path

from agent_service.config import AGENT_ROOT
from agent_service.domain.threads import Alternative, ThreadCreate

BANK = AGENT_ROOT.parent / "app" / "src" / "data" / "exam-r1.json"


@dataclass(frozen=True)
class BankQuestion:
    id: str
    revision: str
    stem: str
    options: dict[str, str]
    key: str

    def thread(self) -> ThreadCreate:
        return ThreadCreate(
            revision=self.revision,
            question_id=self.id,
            stem=self.stem,
            alternatives=[Alternative(label=k, text=v) for k, v in self.options.items()],
        )

    def wrong_letter(self) -> str:
        return next(label for label in self.options if label != self.key)


def scorable_questions(path: Path = BANK) -> list[BankQuestion]:
    bank = json.loads(path.read_text())
    return [
        BankQuestion(q["id"], q["revision"], q["stem"], q["options"], q["key"])
        for q in bank["questions"]
        if q["keyStatus"] == "scored" and q["key"]
    ]
