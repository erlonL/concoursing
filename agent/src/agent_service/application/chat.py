"""Use cases for the debate thread. Knows ports and domain rules, no framework.

Flow of `send_message`:
- `prepare` runs before any byte is streamed, so its failures become plain JSON errors:
  unknown thread, bad key context, Busy/Conflict, CLI missing. It also saves the user turn.
- `stream` yields `delta*` then one `done` or `error` (grammar enforced by `StreamGuard`).
  The assistant turn is saved only on success; any failure saves nothing and rolls the
  provider's session file back to the last good copy.
"""

import uuid
from collections.abc import AsyncIterator, Callable
from dataclasses import dataclass

from agent_service.domain.errors import DomainError, ErrorEnvelope, ErrorKind
from agent_service.domain.idempotency import Decision, decide
from agent_service.domain.policy import DEFAULT_POLICY, Policy
from agent_service.domain.stream import Delta, Done, StreamError, StreamEvent, StreamGuard
from agent_service.domain.threads import MessageCreate, Thread, ThreadCreate, Turn
from agent_service.domain.turn_message import render_turn
from agent_service.ports.chat import ChatModel, ReplyComplete
from agent_service.ports.cli_probe import CliProbe
from agent_service.ports.session_archive import SessionArchive
from agent_service.ports.threads import ThreadRepository

# Safety margin on top of the turn timeout for the in-flight lease.
_LEASE_MARGIN_S = 30.0


@dataclass(frozen=True)
class PreparedMessage:
    thread_id: str
    message: MessageCreate
    decision: Decision


class ChatService:
    def __init__(
        self,
        *,
        threads: ThreadRepository,
        model: ChatModel,
        archive: SessionArchive,
        cli_probe: CliProbe,
        policy: Policy = DEFAULT_POLICY,
        new_session_id: Callable[[], str] = lambda: str(uuid.uuid4()),
    ) -> None:
        self.threads = threads
        self.model = model
        self.archive = archive
        self.cli_probe = cli_probe
        self.policy = policy
        self.new_session_id = new_session_id

    def open_thread(self, question: ThreadCreate) -> tuple[Thread, bool]:
        return self.threads.get_or_create(question)

    def get_thread(self, thread_id: str) -> Thread:
        thread = self.threads.get(thread_id)
        if thread is None:
            raise DomainError(ErrorKind.NOT_FOUND, "Thread not found")
        return thread

    def prepare(self, thread_id: str, message: MessageCreate) -> PreparedMessage:
        question = self.threads.question(thread_id)
        if question is None:
            raise DomainError(ErrorKind.NOT_FOUND, "Thread not found")
        message.key.check_labels(question.labels)
        decision = decide(
            key=message.idempotency_key,
            text=message.text,
            saved=self.threads.saved_messages(thread_id),
            reply_in_flight=self.threads.is_reply_in_flight(thread_id),
        )
        if decision is Decision.REPLAY:
            return PreparedMessage(thread_id, message, decision)
        if not self.cli_probe.found():
            raise DomainError(ErrorKind.CLI_UNAVAILABLE, "Claude CLI was not found")
        if decision is Decision.NEW:
            self.threads.save_user_turn(thread_id, message.idempotency_key, message.text)
        self.threads.begin_reply(thread_id, self.policy.turn_timeout_s + _LEASE_MARGIN_S)
        return PreparedMessage(thread_id, message, decision)

    async def stream(
        self, prepared: PreparedMessage, request_id: str
    ) -> AsyncIterator[StreamEvent]:
        guard = StreamGuard()
        try:
            async for event in self._events(prepared, request_id):
                guard.accept(event)
                yield event
            guard.close()
        finally:
            if prepared.decision is not Decision.REPLAY:
                self.threads.end_reply(prepared.thread_id)

    async def _events(
        self, prepared: PreparedMessage, request_id: str
    ) -> AsyncIterator[StreamEvent]:
        thread_id, message = prepared.thread_id, prepared.message
        if prepared.decision is Decision.REPLAY:
            saved = self.threads.assistant_turn(thread_id, message.idempotency_key)
            if saved is None:  # cannot happen: REPLAY means a reply is saved
                raise DomainError(ErrorKind.INTERNAL, "Saved reply is missing")
            yield Done(turn=saved)
            return

        question = self.threads.question(thread_id)
        assert question is not None
        session_id = self.threads.provider_session(thread_id)
        first = session_id is None
        if session_id is None:
            session_id = self.new_session_id()
        else:
            self.archive.restore_if_missing(session_id)
        prompt = render_turn(
            question=question, key=message.key, text=message.text, first_message=first
        )
        completed = False
        try:
            async for item in self.model.reply(
                session_id=session_id, prompt=prompt, first_message=first
            ):
                if isinstance(item, ReplyComplete):
                    turn = self._save_reply(thread_id, message, item.text, session_id, first)
                    completed = True
                    yield Done(turn=turn)
                    return
                yield Delta(text=item)
            raise DomainError(ErrorKind.PROVIDER_BAD_STREAM, "Reply ended without a result")
        except DomainError as error:
            yield self._error(error.kind, error.message, request_id)
        except Exception:
            yield self._error(ErrorKind.INTERNAL, "Unexpected failure", request_id)
        finally:
            # Also runs when the client disconnects: a turn that did not finish is dropped
            # from the provider's session too, so a retry does not see a half message.
            if not completed:
                self._discard(session_id, first)

    def _save_reply(
        self, thread_id: str, message: MessageCreate, text: str, session_id: str, first: bool
    ) -> Turn:
        turn = self.threads.save_assistant_turn(thread_id, message.idempotency_key, text)
        if first:
            self.threads.set_provider_session(thread_id, session_id)
        self.archive.archive(session_id)
        return turn

    def _discard(self, session_id: str, first: bool) -> None:
        if not first:
            self.archive.rollback(session_id)

    @staticmethod
    def _error(kind: ErrorKind, message: str, request_id: str) -> StreamError:
        return StreamError(error=ErrorEnvelope.of(kind, message, request_id))
