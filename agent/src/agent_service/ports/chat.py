from collections.abc import AsyncIterator
from typing import Protocol

from agent_service.domain.stream import Delta, Done, StreamError
from agent_service.domain.threads import Thread


class ChatModel(Protocol):
    def reply(
        self, thread: Thread, text: str, *, first_message: bool
    ) -> AsyncIterator[Delta | Done | StreamError]:
        """Stream the reply. `first_message` opens the CLI session; later ones resume it."""
