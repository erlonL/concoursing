"""SQLite connection and simple versioned migrations.

`PRAGMA user_version` holds the number of the last applied migration. Files in
`migrations/` are named `NNNN_name.sql` and applied in order, each in one transaction.
"""

import re
import sqlite3
from pathlib import Path

MIGRATIONS = Path(__file__).parent / "migrations"
_NAME = re.compile(r"^(\d{4})_[a-z0-9_]+\.sql$")


def connect(path: str | Path) -> sqlite3.Connection:
    if str(path) != ":memory:":
        Path(path).parent.mkdir(parents=True, exist_ok=True)
    # One connection used from the event loop thread only.
    connection = sqlite3.connect(path, isolation_level=None, check_same_thread=False)
    connection.row_factory = sqlite3.Row
    connection.execute("PRAGMA foreign_keys = ON")
    connection.execute("PRAGMA journal_mode = WAL")
    migrate(connection)
    return connection


def migrate(connection: sqlite3.Connection, directory: Path = MIGRATIONS) -> None:
    current = connection.execute("PRAGMA user_version").fetchone()[0]
    files = sorted(directory.glob("*.sql"))
    numbers = []
    for file in files:
        match = _NAME.match(file.name)
        if match is None:
            raise ValueError(f"bad migration name: {file.name}")
        numbers.append(int(match.group(1)))
    if numbers != list(range(1, len(files) + 1)):
        raise ValueError("migrations must be numbered 0001.. without gaps")
    if current > len(files):
        raise ValueError(f"database is at version {current}, newer than this service")
    for number, file in zip(numbers, files, strict=True):
        if number <= current:
            continue
        connection.execute("BEGIN")
        try:
            for statement in file.read_text().split(";"):
                if statement.strip():
                    connection.execute(statement)
            connection.execute(f"PRAGMA user_version = {number}")
            connection.execute("COMMIT")
        except Exception:
            connection.execute("ROLLBACK")
            raise
