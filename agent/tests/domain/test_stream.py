import pytest

from agent_service.domain.errors import ErrorEnvelope, ErrorKind
from agent_service.domain.stream import Delta, Done, StreamError, StreamGrammarError, StreamGuard
from agent_service.domain.threads import Turn

TURN = Turn(id="t", role="assistant", text="ok", created_at="2026-01-01T00:00:00Z")
ERROR = StreamError(error=ErrorEnvelope.of(ErrorKind.TIMEOUT, "m", "r"))


def test_deltas_then_done_is_valid():
    guard = StreamGuard()
    guard.accept(Delta(text="a"))
    guard.accept(Done(turn=TURN))
    guard.close()


def test_deltas_then_error_is_valid():
    guard = StreamGuard()
    guard.accept(Delta(text="a"))
    guard.accept(ERROR)
    guard.close()


def test_done_alone_is_valid():
    guard = StreamGuard()
    guard.accept(Done(turn=TURN))
    guard.close()


def test_event_after_terminal_is_rejected():
    guard = StreamGuard()
    guard.accept(Done(turn=TURN))
    for event in (Delta(text="x"), Done(turn=TURN), ERROR):
        with pytest.raises(StreamGrammarError):
            guard.accept(event)


def test_stream_must_end_with_terminal_event():
    guard = StreamGuard()
    guard.accept(Delta(text="a"))
    with pytest.raises(StreamGrammarError):
        guard.close()
