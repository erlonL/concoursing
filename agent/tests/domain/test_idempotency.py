import pytest

from agent_service.domain.errors import DomainError, ErrorKind
from agent_service.domain.idempotency import Decision, SavedMessage, decide

SAVED = [SavedMessage("k1", "hi", reply_saved=True), SavedMessage("k2", "yo", reply_saved=False)]


def run(key, text, in_flight=False):
    return decide(key=key, text=text, saved=SAVED, reply_in_flight=in_flight)


def test_new_key_is_new():
    assert run("k3", "x") is Decision.NEW


def test_same_key_same_text_with_reply_replays():
    assert run("k1", "hi") is Decision.REPLAY


def test_same_key_same_text_without_reply_regenerates():
    assert run("k2", "yo") is Decision.REGENERATE


def test_same_key_other_text_conflicts():
    with pytest.raises(DomainError) as info:
        run("k1", "changed")
    assert info.value.kind is ErrorKind.IDEMPOTENCY_CONFLICT


def test_new_message_while_in_flight_is_busy():
    with pytest.raises(DomainError) as info:
        run("k3", "x", in_flight=True)
    assert info.value.kind is ErrorKind.THREAD_BUSY
