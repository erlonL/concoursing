from typing import Protocol

from agent_service.domain.idempotency import SavedMessage
from agent_service.domain.threads import Thread, ThreadCreate, Turn


class ThreadRepository(Protocol):
    def get_or_create(self, context: ThreadCreate) -> tuple[Thread, bool]:
        """Return (thread, created). Existing threads keep their frozen context."""

    def get(self, thread_id: str) -> Thread | None: ...

    def saved_messages(self, thread_id: str) -> list[SavedMessage]: ...

    def is_reply_in_flight(self, thread_id: str) -> bool: ...

    def save_user_turn(self, thread_id: str, key: str, text: str) -> Turn: ...

    def save_assistant_turn(self, thread_id: str, key: str, text: str) -> Turn: ...
