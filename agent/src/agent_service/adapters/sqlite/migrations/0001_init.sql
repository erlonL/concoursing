CREATE TABLE thread (
    id TEXT PRIMARY KEY,
    revision TEXT NOT NULL,
    question_id TEXT NOT NULL,
    context_hash TEXT NOT NULL,
    question_json TEXT NOT NULL,
    created_at TEXT NOT NULL,
    UNIQUE (revision, question_id)
);

CREATE TABLE turn (
    id TEXT PRIMARY KEY,
    thread_id TEXT NOT NULL REFERENCES thread (id),
    seq INTEGER NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
    text TEXT NOT NULL,
    idempotency_key TEXT NOT NULL,
    created_at TEXT NOT NULL,
    UNIQUE (thread_id, seq),
    UNIQUE (thread_id, role, idempotency_key)
);

CREATE TABLE provider_session (
    thread_id TEXT PRIMARY KEY REFERENCES thread (id),
    session_id TEXT NOT NULL,
    created_at TEXT NOT NULL
);
