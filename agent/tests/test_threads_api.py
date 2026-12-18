"""`/v1` threads end to end: HTTP, use case, SQLite, real CLI adapter, fake `claude`."""

import dataclasses
import json

import pytest
from fastapi.testclient import TestClient

from agent_service.adapters.cli.session_archive import encode_cwd
from agent_service.config import Settings
from agent_service.main import create_app
from conftest import ORIGIN

QUESTION = {
    "revision": "r1",
    "question_id": "q1",
    "stem": "Quanto é 1+1?",
    "alternatives": [{"label": "A", "text": "um"}, {"label": "B", "text": "dois"}],
}
REVEALED = {"key_status": "revealed", "official_key": "B", "learner_answer": "A"}
HIDDEN = {"key_status": "hidden"}


@pytest.fixture
def api(fake_claude, tmp_path) -> TestClient:
    settings = Settings(
        _env_file=None,
        allowed_origins=ORIGIN,
        var_dir=tmp_path / "var",
        claude_projects_dir=fake_claude.projects,
        claude_cli=fake_claude.executable,
    )
    return TestClient(create_app(settings), base_url="http://127.0.0.1:8000")


def open_thread(api) -> str:
    return api.post("/v1/threads", json=QUESTION).json()["id"]


def send(api, thread_id, text="Explique.", key="k1", context=REVEALED):
    return api.post(
        f"/v1/threads/{thread_id}/messages",
        json={"text": text, "idempotency_key": key, "key": context},
    )


def events(response) -> list[dict]:
    assert response.headers["content-type"].startswith("text/event-stream")
    found = []
    for block in response.text.strip().split("\n\n"):
        name, data = block.split("\n")
        assert name == f"event: {json.loads(data[6:])['event']}"
        found.append(json.loads(data[6:]))
    return found


def roles(api, thread_id) -> list[str]:
    return [t["role"] for t in api.get(f"/v1/threads/{thread_id}").json()["turns"]]


def test_opening_the_same_question_twice_returns_the_same_thread(api):
    first = api.post("/v1/threads", json=QUESTION)
    again = api.post("/v1/threads", json={**QUESTION, "stem": "outro"})
    assert (first.status_code, again.status_code) == (201, 200)
    assert first.json()["id"] == again.json()["id"]


def test_invalid_question_is_a_validation_error(api):
    assert api.post("/v1/threads", json={**QUESTION, "alternatives": []}).status_code == 422


def test_reply_streams_deltas_then_done_and_is_saved(api):
    thread_id = open_thread(api)
    got = events(send(api, thread_id))
    assert [e["event"] for e in got] == ["delta", "delta", "done"]
    assert "".join(e["text"] for e in got[:-1]) == "Olá, mundo"
    assert got[-1]["turn"]["text"] == "Olá, mundo"
    thread = api.get(f"/v1/threads/{thread_id}").json()
    assert [(t["role"], t["text"]) for t in thread["turns"]] == [
        ("user", "Explique."),
        ("assistant", "Olá, mundo"),
    ]


def test_same_idempotency_key_creates_one_turn_and_no_second_cli_call(api, fake_claude):
    thread_id = open_thread(api)
    send(api, thread_id)
    replay = events(send(api, thread_id))
    assert [e["event"] for e in replay] == ["done"]
    assert replay[0]["turn"]["text"] == "Olá, mundo"
    assert roles(api, thread_id) == ["user", "assistant"]
    assert len(fake_claude.calls()) == 1


def test_same_key_with_other_text_is_a_conflict(api):
    thread_id = open_thread(api)
    send(api, thread_id)
    response = send(api, thread_id, text="Outra coisa.")
    assert (response.status_code, response.json()["error"]["kind"]) == (
        409,
        "idempotency_conflict",
    )


def test_a_reply_in_flight_makes_the_thread_busy(api):
    thread_id = open_thread(api)
    api.app.state.chat.threads.begin_reply(thread_id, 60)
    response = send(api, thread_id)
    assert (response.status_code, response.json()["error"]["kind"]) == (409, "thread_busy")


def test_the_lock_is_released_after_the_stream(api):
    thread_id = open_thread(api)
    send(api, thread_id)
    assert send(api, thread_id, key="k2").status_code == 200


def test_unknown_thread_is_not_found(api):
    assert api.get("/v1/threads/nope").json()["error"]["kind"] == "not_found"
    assert send(api, "nope").json()["error"]["kind"] == "not_found"


def test_label_outside_the_question_is_invalid_context(api):
    thread_id = open_thread(api)
    response = send(api, thread_id, context={"key_status": "revealed", "official_key": "Z"})
    assert (response.status_code, response.json()["error"]["kind"]) == (422, "invalid_context")
    assert roles(api, thread_id) == []


def test_missing_cli_is_plain_json_and_saves_nothing(api, tmp_path):
    api.app.state.chat.cli_probe = type("Gone", (), {"found": lambda self: False})()
    thread_id = open_thread(api)
    response = send(api, thread_id)
    assert (response.status_code, response.json()["error"]["kind"]) == (503, "cli_unavailable")
    assert roles(api, thread_id) == []


@pytest.mark.parametrize(
    ("mode", "kind"),
    [("exit1", "provider_failed"), ("badjson", "provider_bad_stream"),
     ("noresult", "provider_bad_stream"), ("error_result", "provider_failed")],
)  # fmt: skip
def test_provider_failure_ends_with_an_error_event_and_no_assistant_turn(
    api, monkeypatch, mode, kind
):
    monkeypatch.setenv("FAKE_CLAUDE_MODE", mode)
    thread_id = open_thread(api)
    got = events(send(api, thread_id))
    assert got[-1]["event"] == "error"
    assert got[-1]["error"]["error"]["kind"] == kind
    assert got[-1]["error"]["error"]["request_id"]
    assert all(e["event"] != "done" for e in got)
    assert roles(api, thread_id) == ["user"]


def test_timeout_is_its_own_error(api, monkeypatch):
    monkeypatch.setenv("FAKE_CLAUDE_MODE", "hang")
    model = api.app.state.chat.model
    model.policy = dataclasses.replace(model.policy, turn_timeout_s=0.5)
    thread_id = open_thread(api)
    got = events(send(api, thread_id))
    assert got[-1]["error"]["error"]["kind"] == "timeout"
    assert roles(api, thread_id) == ["user"]


def test_retry_after_a_failure_does_not_duplicate_the_user_turn(api, monkeypatch):
    thread_id = open_thread(api)
    monkeypatch.setenv("FAKE_CLAUDE_MODE", "exit1")
    send(api, thread_id)
    monkeypatch.delenv("FAKE_CLAUDE_MODE")
    got = events(send(api, thread_id))
    assert got[-1]["event"] == "done"
    assert roles(api, thread_id) == ["user", "assistant"]


def test_first_turn_opens_the_session_and_later_turns_resume_it(api, fake_claude):
    thread_id = open_thread(api)
    send(api, thread_id)
    send(api, thread_id, text="E agora?", key="k2")
    first, second = (c["argv"] for c in fake_claude.calls())
    session = first[first.index("--session-id") + 1]
    assert second[second.index("--resume") + 1] == session
    assert "--session-id" not in second


def test_a_failed_first_turn_is_retried_as_a_first_turn(api, fake_claude, monkeypatch):
    thread_id = open_thread(api)
    monkeypatch.setenv("FAKE_CLAUDE_MODE", "exit1")
    send(api, thread_id)
    monkeypatch.delenv("FAKE_CLAUDE_MODE")
    send(api, thread_id)
    assert all("--session-id" in c["argv"] for c in fake_claude.calls())


def test_only_the_new_message_is_sent_on_later_turns(api, fake_claude):
    thread_id = open_thread(api)
    send(api, thread_id)
    send(api, thread_id, text="E agora?", key="k2")
    first, second = (c["stdin"] for c in fake_claude.calls())
    assert "Quanto é 1+1?" in first and "Explique." in first
    assert "Quanto é 1+1?" not in second and "Explique." not in second
    assert "E agora?" in second


def test_key_visibility_follows_each_message(api, fake_claude):
    thread_id = open_thread(api)
    send(api, thread_id, key="k1", context=HIDDEN)
    send(api, thread_id, key="k2", context=REVEALED)
    hidden, shown = (c["stdin"] for c in fake_claude.calls())
    assert "OCULTO" in hidden and "gabarito oficial é" not in hidden
    assert "gabarito oficial é B" in shown and "OCULTO" not in shown


def test_archive_matches_claudes_file_after_each_turn(api, fake_claude, tmp_path):
    thread_id = open_thread(api)
    send(api, thread_id)
    send(api, thread_id, text="E agora?", key="k2")
    (archived,) = (tmp_path / "var" / "archive").glob("*.jsonl")
    live = fake_claude.projects / encode_cwd(tmp_path / "var" / "claude-cwd") / archived.name
    assert archived.read_bytes() == live.read_bytes()
    assert len(live.read_text().splitlines()) == 2


def test_deleted_session_file_is_restored_and_the_thread_continues(api, fake_claude, tmp_path):
    thread_id = open_thread(api)
    send(api, thread_id)
    (archived,) = (tmp_path / "var" / "archive").glob("*.jsonl")
    live = fake_claude.projects / encode_cwd(tmp_path / "var" / "claude-cwd") / archived.name
    live.unlink()
    got = events(send(api, thread_id, text="E agora?", key="k2"))
    assert got[-1]["event"] == "done"
    lines = live.read_text().splitlines()
    assert len(lines) == 2  # the first turn came back from the archive, then the new one
    assert "Explique." in json.loads(lines[0])["user"]
    assert "--resume" in fake_claude.calls()[-1]["argv"]


def test_a_failed_later_turn_rolls_the_session_file_back(api, fake_claude, tmp_path, monkeypatch):
    thread_id = open_thread(api)
    send(api, thread_id)
    (archived,) = (tmp_path / "var" / "archive").glob("*.jsonl")
    live = fake_claude.projects / encode_cwd(tmp_path / "var" / "claude-cwd") / archived.name
    monkeypatch.setenv("FAKE_CLAUDE_MODE", "exit1")
    send(api, thread_id, text="vai falhar", key="k2")
    assert live.read_bytes() == archived.read_bytes()
    assert len(live.read_text().splitlines()) == 1
