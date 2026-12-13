import sqlite3
import time
import uuid
from datetime import UTC, datetime

from agent_service.domain.idempotency import SavedMessage
from agent_service.domain.threads import Thread, ThreadCreate, Turn


def _now() -> str:
    return datetime.now(UTC).isoformat()


def _turn(row: sqlite3.Row) -> Turn:
    return Turn(
        id=row["id"],
        role=row["role"],
        text=row["text"],
        created_at=datetime.fromisoformat(row["created_at"]),
    )


class SqliteThreads:
    """`ThreadRepository` on SQLite. Used from the event loop thread only."""

    def __init__(self, connection: sqlite3.Connection) -> None:
        self.db = connection
        # Single process: a reply in flight is in-memory state, gone after a restart.
        # thread id -> monotonic expiry, so a stream that never starts cannot block forever.
        self._in_flight: dict[str, float] = {}

    def get_or_create(self, question: ThreadCreate) -> tuple[Thread, bool]:
        row = self._thread_row(question.revision, question.question_id)
        created = row is None
        if row is None:
            self.db.execute(
                "INSERT INTO thread (id, revision, question_id, context_hash, question_json,"
                " created_at) VALUES (?, ?, ?, ?, ?, ?)",
                (
                    str(uuid.uuid4()),
                    question.revision,
                    question.question_id,
                    question.context_hash(),
                    question.model_dump_json(),
                    _now(),
                ),
            )
            row = self._thread_row(question.revision, question.question_id)
        assert row is not None
        return self._thread(row), created

    def get(self, thread_id: str) -> Thread | None:
        row = self.db.execute("SELECT * FROM thread WHERE id = ?", (thread_id,)).fetchone()
        return self._thread(row) if row else None

    def question(self, thread_id: str) -> ThreadCreate | None:
        row = self.db.execute(
            "SELECT question_json FROM thread WHERE id = ?", (thread_id,)
        ).fetchone()
        return ThreadCreate.model_validate_json(row["question_json"]) if row else None

    def saved_messages(self, thread_id: str) -> list[SavedMessage]:
        rows = self.db.execute(
            "SELECT u.idempotency_key, u.text, EXISTS ("
            " SELECT 1 FROM turn a WHERE a.thread_id = u.thread_id AND a.role = 'assistant'"
            " AND a.idempotency_key = u.idempotency_key) AS replied"
            " FROM turn u WHERE u.thread_id = ? AND u.role = 'user' ORDER BY u.seq",
            (thread_id,),
        ).fetchall()
        return [SavedMessage(r["idempotency_key"], r["text"], bool(r["replied"])) for r in rows]

    def is_reply_in_flight(self, thread_id: str) -> bool:
        return self._in_flight.get(thread_id, 0.0) > time.monotonic()

    def begin_reply(self, thread_id: str, lease_s: float) -> None:
        self._in_flight[thread_id] = time.monotonic() + lease_s

    def end_reply(self, thread_id: str) -> None:
        self._in_flight.pop(thread_id, None)

    def save_user_turn(self, thread_id: str, key: str, text: str) -> Turn:
        return self._save_turn(thread_id, "user", key, text)

    def save_assistant_turn(self, thread_id: str, key: str, text: str) -> Turn:
        return self._save_turn(thread_id, "assistant", key, text)

    def assistant_turn(self, thread_id: str, key: str) -> Turn | None:
        row = self.db.execute(
            "SELECT * FROM turn WHERE thread_id = ? AND role = 'assistant'"
            " AND idempotency_key = ?",
            (thread_id, key),
        ).fetchone()
        return _turn(row) if row else None

    def provider_session(self, thread_id: str) -> str | None:
        row = self.db.execute(
            "SELECT session_id FROM provider_session WHERE thread_id = ?", (thread_id,)
        ).fetchone()
        return row["session_id"] if row else None

    def set_provider_session(self, thread_id: str, session_id: str) -> None:
        self.db.execute(
            "INSERT INTO provider_session (thread_id, session_id, created_at) VALUES (?, ?, ?)",
            (thread_id, session_id, _now()),
        )

    def _save_turn(self, thread_id: str, role: str, key: str, text: str) -> Turn:
        turn_id = str(uuid.uuid4())
        self.db.execute(
            "INSERT INTO turn (id, thread_id, seq, role, text, idempotency_key, created_at)"
            " VALUES (?, ?, (SELECT COALESCE(MAX(seq), 0) + 1 FROM turn WHERE thread_id = ?),"
            " ?, ?, ?, ?)",
            (turn_id, thread_id, thread_id, role, text, key, _now()),
        )
        return _turn(self.db.execute("SELECT * FROM turn WHERE id = ?", (turn_id,)).fetchone())

    def _thread_row(self, revision: str, question_id: str) -> sqlite3.Row | None:
        return self.db.execute(
            "SELECT * FROM thread WHERE revision = ? AND question_id = ?", (revision, question_id)
        ).fetchone()

    def _thread(self, row: sqlite3.Row) -> Thread:
        turns = self.db.execute(
            "SELECT * FROM turn WHERE thread_id = ? ORDER BY seq", (row["id"],)
        ).fetchall()
        return Thread(
            id=row["id"],
            revision=row["revision"],
            question_id=row["question_id"],
            context_hash=row["context_hash"],
            created_at=datetime.fromisoformat(row["created_at"]),
            turns=[_turn(t) for t in turns],
        )
