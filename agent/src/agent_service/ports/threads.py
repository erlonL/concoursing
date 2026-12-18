from typing import Protocol

from agent_service.domain.idempotency import SavedMessage
from agent_service.domain.threads import Thread, ThreadCreate, Turn


class ThreadRepository(Protocol):
    def get_or_create(self, question: ThreadCreate) -> tuple[Thread, bool]:
        """Return (thread, created). Existing threads keep their frozen question."""

    def get(self, thread_id: str) -> Thread | None: ...

    def question(self, thread_id: str) -> ThreadCreate | None:
        """The frozen question the thread was created with."""

    def saved_messages(self, thread_id: str) -> list[SavedMessage]: ...

    def is_reply_in_flight(self, thread_id: str) -> bool: ...

    def begin_reply(self, thread_id: str, lease_s: float) -> None:
        """Mark a reply in flight. The mark expires after `lease_s` as a safety net."""

    def end_reply(self, thread_id: str) -> None: ...

    def save_user_turn(self, thread_id: str, key: str, text: str) -> Turn: ...

    def save_assistant_turn(self, thread_id: str, key: str, text: str) -> Turn: ...

    def assistant_turn(self, thread_id: str, key: str) -> Turn | None:
        """The saved reply for an idempotency key, if any."""

    def provider_session(self, thread_id: str) -> str | None:
        """The provider's session id (a UUID string), once the first turn has started."""

    def set_provider_session(self, thread_id: str, session_id: str) -> None: ...
