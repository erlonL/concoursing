"""Thread, turn and message rules.

Hard rules:
- A thread's natural key is (revision, question_id). The context is frozen on creation;
  later creates for the same key return the existing thread and ignore context changes.
- A question has 2 to 8 alternatives with unique labels, in presented order.
- `official_key` is required when `key_status` is "revealed" and must be null otherwise.
  When the key is hidden the app does not send it; the agent knows only what is in the body.
- `learner_answer`, when given, is the label of one of the alternatives.
- A message has no history: the Claude CLI session keeps the conversation.
"""

import hashlib
import json
from datetime import datetime
from typing import Literal, Self

from pydantic import BaseModel, Field, model_validator

from .policy import DEFAULT_POLICY

KeyStatus = Literal["revealed", "hidden", "annulled"]


class Alternative(BaseModel):
    label: str = Field(min_length=1)
    text: str


class ThreadCreate(BaseModel):
    revision: str = Field(min_length=1)
    question_id: str = Field(min_length=1)
    stem: str
    alternatives: list[Alternative] = Field(min_length=2, max_length=8)
    key_status: KeyStatus
    official_key: str | None = None
    learner_answer: str | None = None

    @model_validator(mode="after")
    def _context_is_consistent(self) -> Self:
        labels = [a.label for a in self.alternatives]
        if len(set(labels)) != len(labels):
            raise ValueError("alternative labels must be unique")
        if self.key_status == "revealed":
            if self.official_key is None:
                raise ValueError("official_key is required when key_status is revealed")
            if self.official_key not in labels:
                raise ValueError("official_key must be one of the alternative labels")
        elif self.official_key is not None:
            raise ValueError("official_key must be null unless key_status is revealed")
        if self.learner_answer is not None and self.learner_answer not in labels:
            raise ValueError("learner_answer must be one of the alternative labels")
        return self

    @property
    def natural_key(self) -> tuple[str, str]:
        return (self.revision, self.question_id)

    def context_hash(self) -> str:
        payload = json.dumps(self.model_dump(mode="json"), sort_keys=True, ensure_ascii=False)
        return hashlib.sha256(payload.encode()).hexdigest()


class Turn(BaseModel):
    id: str
    role: Literal["user", "assistant"]
    text: str
    created_at: datetime


class Thread(BaseModel):
    id: str
    revision: str
    question_id: str
    context_hash: str
    created_at: datetime
    turns: list[Turn] = Field(default_factory=list)


class MessageCreate(BaseModel):
    text: str = Field(min_length=1, max_length=DEFAULT_POLICY.max_message_chars)
    idempotency_key: str = Field(min_length=1, max_length=DEFAULT_POLICY.max_idempotency_key_chars)
