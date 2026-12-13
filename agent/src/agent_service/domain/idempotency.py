"""What to do with a message, given what the thread already holds.

Hard rules, scoped to (thread, idempotency_key):
- Another message while a reply is in flight: Busy (`thread_busy`).
- Same key, different text: Conflict (`idempotency_conflict`).
- Same key, same text, reply saved: Replay. No CLI call; stream one `done` with the saved turn.
- Same key, same text, no reply saved: Regenerate. Do not duplicate the user turn.
- Otherwise: New. Save the user turn on accept; save the assistant turn only on `done`.
"""

from dataclasses import dataclass
from enum import StrEnum

from .errors import DomainError, ErrorKind


class Decision(StrEnum):
    NEW = "new"
    REPLAY = "replay"
    REGENERATE = "regenerate"


@dataclass(frozen=True)
class SavedMessage:
    """A user message already accepted on the thread."""

    idempotency_key: str
    text: str
    reply_saved: bool


def decide(*, key: str, text: str, saved: list[SavedMessage], reply_in_flight: bool) -> Decision:
    """Return the decision or raise `DomainError` for Busy/Conflict."""
    existing = next((m for m in saved if m.idempotency_key == key), None)
    if existing is not None and existing.text != text:
        raise DomainError(ErrorKind.IDEMPOTENCY_CONFLICT, "Idempotency key reused with other text")
    if reply_in_flight:
        raise DomainError(ErrorKind.THREAD_BUSY, "The thread already has a reply in progress")
    if existing is None:
        return Decision.NEW
    return Decision.REPLAY if existing.reply_saved else Decision.REGENERATE
