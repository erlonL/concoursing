"""SSE grammar for `POST /v1/threads/{id}/messages`.

Hard rules:
- The response is `delta*` followed by exactly one terminal event: `done` or `error`.
- `done.turn.text` is final and wins over the concatenated deltas.
- No assistant turn is saved after an `error`.
- Failures detected before streaming starts are plain JSON, not SSE.
"""

from typing import Annotated, Literal

from pydantic import BaseModel, Field

from .errors import ErrorEnvelope
from .threads import Turn


class Delta(BaseModel):
    event: Literal["delta"] = "delta"
    text: str


class Done(BaseModel):
    event: Literal["done"] = "done"
    turn: Turn


class StreamError(BaseModel):
    event: Literal["error"] = "error"
    error: ErrorEnvelope


StreamEvent = Annotated[Delta | Done | StreamError, Field(discriminator="event")]


class StreamGrammarError(Exception):
    pass


class StreamGuard:
    """Feed events in order; raises if the grammar is broken."""

    def __init__(self) -> None:
        self.finished = False

    def accept(self, event: Delta | Done | StreamError) -> None:
        if self.finished:
            raise StreamGrammarError("event after terminal event")
        if not isinstance(event, Delta):
            self.finished = True

    def close(self) -> None:
        if not self.finished:
            raise StreamGrammarError("stream ended without done or error")
