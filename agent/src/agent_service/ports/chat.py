from collections.abc import AsyncIterator
from dataclasses import dataclass
from typing import Protocol


@dataclass(frozen=True)
class ReplyComplete:
    """Last item of a successful reply. `text` is final and wins over the streamed chunks."""

    text: str


class ChatModel(Protocol):
    def reply(
        self, *, session_id: str, prompt: str, first_message: bool
    ) -> AsyncIterator[str | ReplyComplete]:
        """Stream text chunks, then one `ReplyComplete`.

        `first_message` opens the provider session `session_id`; later calls resume it with
        only the new prompt. Failures raise `DomainError` (cli_unavailable, timeout,
        provider_failed, provider_bad_stream); nothing partial is ever "complete".
        """
