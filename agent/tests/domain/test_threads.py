import pytest
from pydantic import ValidationError

from agent_service.domain.threads import MessageCreate, ThreadCreate


def context(**over):
    base = {
        "revision": "r1",
        "question_id": "q1",
        "stem": "?",
        "alternatives": [{"label": "A", "text": "a"}, {"label": "B", "text": "b"}],
        "key_status": "hidden",
    }
    return {**base, **over}


def test_valid_hidden_context():
    assert ThreadCreate(**context()).natural_key == ("r1", "q1")


def test_revealed_requires_key_in_labels():
    ThreadCreate(**context(key_status="revealed", official_key="A"))
    with pytest.raises(ValidationError):
        ThreadCreate(**context(key_status="revealed"))
    with pytest.raises(ValidationError):
        ThreadCreate(**context(key_status="revealed", official_key="Z"))


@pytest.mark.parametrize("status", ["hidden", "annulled"])
def test_key_must_be_null_unless_revealed(status):
    with pytest.raises(ValidationError):
        ThreadCreate(**context(key_status=status, official_key="A"))


def test_alternative_count_bounds():
    one = [{"label": "A", "text": "a"}]
    nine = [{"label": str(i), "text": "x"} for i in range(9)]
    for alts in (one, nine):
        with pytest.raises(ValidationError):
            ThreadCreate(**context(alternatives=alts))


def test_labels_unique_and_answer_known():
    dup = [{"label": "A", "text": "a"}, {"label": "A", "text": "b"}]
    with pytest.raises(ValidationError):
        ThreadCreate(**context(alternatives=dup))
    with pytest.raises(ValidationError):
        ThreadCreate(**context(learner_answer="Z"))


def test_context_hash_is_stable_and_sensitive():
    a = ThreadCreate(**context())
    assert a.context_hash() == ThreadCreate(**context()).context_hash()
    assert a.context_hash() != ThreadCreate(**context(stem="other")).context_hash()


@pytest.mark.parametrize(
    "body",
    [
        {"text": "", "idempotency_key": "k"},
        {"text": "x" * 4001, "idempotency_key": "k"},
        {"text": "x", "idempotency_key": ""},
        {"text": "x", "idempotency_key": "k" * 65},
    ],
)
def test_message_bounds(body):
    with pytest.raises(ValidationError):
        MessageCreate(**body)


def test_message_at_limits():
    MessageCreate(text="x" * 4000, idempotency_key="k" * 64)
