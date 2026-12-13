import sqlite3

import pytest

from agent_service.adapters.sqlite.db import connect, migrate
from agent_service.adapters.sqlite.threads import SqliteThreads
from agent_service.domain.threads import ThreadCreate


def question(**over) -> ThreadCreate:
    base = {
        "revision": "r1",
        "question_id": "q1",
        "stem": "?",
        "alternatives": [{"label": "A", "text": "a"}, {"label": "B", "text": "b"}],
    }
    return ThreadCreate(**{**base, **over})


@pytest.fixture
def repo(tmp_path) -> SqliteThreads:
    return SqliteThreads(connect(tmp_path / "agent.db"))


def test_same_question_twice_returns_the_same_thread(repo):
    first, created = repo.get_or_create(question())
    again, created_again = repo.get_or_create(question(stem="changed"))
    assert (created, created_again) == (True, False)
    assert again.id == first.id
    assert repo.question(first.id).stem == "?"  # frozen


def test_other_question_gets_another_thread(repo):
    a, _ = repo.get_or_create(question())
    b, _ = repo.get_or_create(question(question_id="q2"))
    assert a.id != b.id


def test_turns_are_ordered_and_replies_are_matched_by_key(repo):
    thread, _ = repo.get_or_create(question())
    repo.save_user_turn(thread.id, "k1", "oi")
    assert [m.reply_saved for m in repo.saved_messages(thread.id)] == [False]
    repo.save_assistant_turn(thread.id, "k1", "olá")
    repo.save_user_turn(thread.id, "k2", "e agora?")
    assert [(m.idempotency_key, m.reply_saved) for m in repo.saved_messages(thread.id)] == [
        ("k1", True),
        ("k2", False),
    ]
    assert [t.role for t in repo.get(thread.id).turns] == ["user", "assistant", "user"]
    assert repo.assistant_turn(thread.id, "k1").text == "olá"
    assert repo.assistant_turn(thread.id, "k2") is None


def test_one_user_turn_per_key(repo):
    thread, _ = repo.get_or_create(question())
    repo.save_user_turn(thread.id, "k1", "oi")
    with pytest.raises(sqlite3.IntegrityError):
        repo.save_user_turn(thread.id, "k1", "oi")


def test_in_flight_flag(repo):
    thread, _ = repo.get_or_create(question())
    assert not repo.is_reply_in_flight(thread.id)
    repo.begin_reply(thread.id, 60)
    assert repo.is_reply_in_flight(thread.id)
    repo.end_reply(thread.id)
    assert not repo.is_reply_in_flight(thread.id)


def test_provider_session_is_stored_once(repo):
    thread, _ = repo.get_or_create(question())
    assert repo.provider_session(thread.id) is None
    repo.set_provider_session(thread.id, "abc")
    assert repo.provider_session(thread.id) == "abc"


def test_data_survives_reopening_the_database(tmp_path):
    path = tmp_path / "agent.db"
    thread, _ = SqliteThreads(connect(path)).get_or_create(question())
    again, created = SqliteThreads(connect(path)).get_or_create(question())
    assert (again.id, created) == (thread.id, False)


def test_migrations_are_applied_in_order_and_only_once(tmp_path):
    folder = tmp_path / "m"
    folder.mkdir()
    (folder / "0001_a.sql").write_text("CREATE TABLE a (x INTEGER);")
    db = sqlite3.connect(":memory:", isolation_level=None)
    migrate(db, folder)
    (folder / "0002_b.sql").write_text("CREATE TABLE b (x INTEGER);")
    migrate(db, folder)
    migrate(db, folder)  # idempotent
    assert db.execute("PRAGMA user_version").fetchone()[0] == 2


def test_migration_gap_and_newer_database_are_rejected(tmp_path):
    folder = tmp_path / "m"
    folder.mkdir()
    (folder / "0002_b.sql").write_text("CREATE TABLE b (x INTEGER);")
    with pytest.raises(ValueError, match="without gaps"):
        migrate(sqlite3.connect(":memory:"), folder)
    newer = sqlite3.connect(":memory:", isolation_level=None)
    newer.execute("PRAGMA user_version = 5")
    (folder / "0002_b.sql").unlink()
    (folder / "0001_a.sql").write_text("CREATE TABLE a (x INTEGER);")
    with pytest.raises(ValueError, match="newer"):
        migrate(newer, folder)


def test_failed_migration_rolls_back(tmp_path):
    folder = tmp_path / "m"
    folder.mkdir()
    (folder / "0001_a.sql").write_text("CREATE TABLE a (x INTEGER); CREATE TABLE a (y INTEGER);")
    db = sqlite3.connect(":memory:", isolation_level=None)
    with pytest.raises(sqlite3.OperationalError):
        migrate(db, folder)
    assert db.execute("PRAGMA user_version").fetchone()[0] == 0
    assert db.execute("SELECT name FROM sqlite_master WHERE name = 'a'").fetchone() is None


def test_in_flight_lease_expires(repo):
    thread, _ = repo.get_or_create(question())
    repo.begin_reply(thread.id, -1)
    assert not repo.is_reply_in_flight(thread.id)
