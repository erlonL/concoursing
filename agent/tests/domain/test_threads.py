import pytest
from pydantic import ValidationError

from agent_service.domain.errors import DomainError, ErrorKind
from agent_service.domain.threads import KeyContext, MessageCreate, ThreadCreate

LABELS = ["A", "B"]


def question(**over):
    base = {
        "revision": "r1",
        "question_id": "q1",
        "stem": "?",
        "alternatives": [{"label": "A", "text": "a"}, {"label": "B", "text": "b"}],
    }
    return {**base, **over}


def test_valid_question():
    thread = ThreadCreate(**question())
    assert thread.natural_key == ("r1", "q1")
    assert thread.labels == LABELS


def test_alternative_count_bounds():
    one = [{"label": "A", "text": "a"}]
    nine = [{"label": str(i), "text": "x"} for i in range(9)]
    for alts in (one, nine):
        with pytest.raises(ValidationError):
            ThreadCreate(**question(alternatives=alts))


def test_labels_unique():
    dup = [{"label": "A", "text": "a"}, {"label": "A", "text": "b"}]
    with pytest.raises(ValidationError):
        ThreadCreate(**question(alternatives=dup))


def test_context_hash_is_stable_and_sensitive():
    a = ThreadCreate(**question())
    assert a.context_hash() == ThreadCreate(**question()).context_hash()
    assert a.context_hash() != ThreadCreate(**question(stem="other")).context_hash()


def test_revealed_requires_a_key():
    KeyContext(key_status="revealed", official_key="A")
    with pytest.raises(ValidationError):
        KeyContext(key_status="revealed")


@pytest.mark.parametrize("status", ["hidden", "annulled"])
def test_key_must_be_null_unless_revealed(status):
    KeyContext(key_status=status)
    with pytest.raises(ValidationError):
        KeyContext(key_status=status, official_key="A")


def test_labels_are_checked_against_the_thread():
    KeyContext(key_status="revealed", official_key="A", learner_answer="B").check_labels(LABELS)
    for bad in (
        KeyContext(key_status="revealed", official_key="Z"),
        KeyContext(key_status="hidden", learner_answer="Z"),
    ):
        with pytest.raises(DomainError) as error:
            bad.check_labels(LABELS)
        assert error.value.kind is ErrorKind.INVALID_CONTEXT


HIDDEN = {"key_status": "hidden"}


@pytest.mark.parametrize(
    "body",
    [
        {"text": "", "idempotency_key": "k", "key": HIDDEN},
        {"text": "x" * 4001, "idempotency_key": "k", "key": HIDDEN},
        {"text": "x", "idempotency_key": "", "key": HIDDEN},
        {"text": "x", "idempotency_key": "k" * 65, "key": HIDDEN},
        {"text": "x", "idempotency_key": "k"},
    ],
)
def test_message_bounds(body):
    with pytest.raises(ValidationError):
        MessageCreate(**body)


def test_message_at_limits():
    MessageCreate(text="x" * 4000, idempotency_key="k" * 64, key=HIDDEN)
