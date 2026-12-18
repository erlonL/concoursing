"""Thread, turn and message rules.

Hard rules:
- A thread's natural key is (revision, question_id). The question (stem and alternatives)
  is frozen on creation; later creates for the same key return the existing thread and
  ignore changes.
- A question has 2 to 8 alternatives with unique labels, in presented order.
- Key visibility is not part of the thread: every message carries the current `KeyContext`.
  The same thread can be asked about while the key is hidden and again once it is shown.
- `official_key` is required when `key_status` is "revealed" and must be null otherwise.
  When the key is hidden the app does not send it; the agent knows only what is in the body.
- `learner_answer`, when given, is the label of one of the alternatives (checked against the
  stored thread with `KeyContext.check_labels`, since the message does not repeat them).
- A message has no history: the Claude CLI session keeps the conversation.
"""

import hashlib
import json
from datetime import datetime
from typing import Literal, Self

from pydantic import BaseModel, Field, model_validator

from .errors import DomainError, ErrorKind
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

    @model_validator(mode="after")
    def _labels_are_unique(self) -> Self:
        labels = [a.label for a in self.alternatives]
        if len(set(labels)) != len(labels):
            raise ValueError("alternative labels must be unique")
        return self

    @property
    def natural_key(self) -> tuple[str, str]:
        return (self.revision, self.question_id)

    @property
    def labels(self) -> list[str]:
        return [a.label for a in self.alternatives]

    def context_hash(self) -> str:
        payload = json.dumps(self.model_dump(mode="json"), sort_keys=True, ensure_ascii=False)
        return hashlib.sha256(payload.encode()).hexdigest()


class KeyContext(BaseModel):
    """What the learner can currently see about the answer, sent with every message."""

    key_status: KeyStatus
    official_key: str | None = None
    learner_answer: str | None = None

    @model_validator(mode="after")
    def _key_matches_status(self) -> Self:
        if self.key_status == "revealed" and self.official_key is None:
            raise ValueError("official_key is required when key_status is revealed")
        if self.key_status != "revealed" and self.official_key is not None:
            raise ValueError("official_key must be null unless key_status is revealed")
        return self

    def check_labels(self, labels: list[str]) -> None:
        """Raise `invalid_context` when a letter is not one of the thread's alternatives."""
        fields = {"official_key": self.official_key, "learner_answer": self.learner_answer}
        for field, value in fields.items():
            if value is not None and value not in labels:
                raise DomainError(
                    ErrorKind.INVALID_CONTEXT, f"{field} must be one of the alternative labels"
                )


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
    key: KeyContext
