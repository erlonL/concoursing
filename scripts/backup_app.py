#!/usr/bin/env python3
"""Make a consistent, timestamped backup of the app-owned SQLite database."""

from __future__ import annotations

import argparse
import hashlib
import json
import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from uuid import uuid4


ROOT = Path(__file__).resolve().parents[1]
BANK_MANIFEST = ROOT / "app/src/data/exam-r1.manifest.json"


def sha256(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def backup(source: Path, directory: Path) -> Path:
    if not source.is_file():
        raise ValueError(f"SQLite source does not exist: {source}")
    destination = directory / f"app-{datetime.now(timezone.utc):%Y%m%dT%H%M%SZ}-{uuid4().hex[:8]}"
    destination.mkdir(parents=True, exist_ok=False)
    target = destination / "study.db"
    with sqlite3.connect(f"file:{source.resolve()}?mode=ro", uri=True) as source_db:
        with sqlite3.connect(target) as target_db:
            source_db.backup(target_db)
            if target_db.execute("PRAGMA integrity_check").fetchone()[0] != "ok":
                raise ValueError("Backup failed SQLite integrity check")
            migrations = [row[0] for row in target_db.execute("SELECT name FROM app_migration ORDER BY name")]
            revisions = [row[0] for row in target_db.execute("SELECT DISTINCT revision FROM quiz_session ORDER BY revision")]
    bank = json.loads(BANK_MANIFEST.read_text(encoding="utf-8"))
    manifest = {
        "createdAt": datetime.now(timezone.utc).isoformat(),
        "source": str(source.resolve()),
        "sqliteSha256": sha256(target),
        "bankRevision": bank["revision"],
        "bankSha256": bank["bankSha256"],
        "storedRevisions": revisions,
        "migrations": migrations,
    }
    (destination / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    return destination


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path, help="App SQLite file")
    parser.add_argument("--output", type=Path, default=ROOT / "backups")
    args = parser.parse_args()
    print(backup(args.source, args.output))


if __name__ == "__main__":
    main()
