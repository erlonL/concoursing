#!/usr/bin/env python3
"""Restore an app SQLite backup into a fresh file after verifying its manifest."""

from __future__ import annotations

import argparse
import hashlib
import json
import sqlite3
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
BANK_MANIFEST = ROOT / "app/src/data/exam-r1.manifest.json"


def sha256(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def restore(backup_dir: Path, target: Path) -> None:
    source = backup_dir / "study.db"
    manifest = json.loads((backup_dir / "manifest.json").read_text(encoding="utf-8"))
    bank = json.loads(BANK_MANIFEST.read_text(encoding="utf-8"))
    if target.exists():
        raise ValueError(f"Refusing to overwrite existing target: {target}")
    if manifest["sqliteSha256"] != sha256(source):
        raise ValueError("Backup SQLite hash mismatch")
    if manifest["bankRevision"] != bank["revision"] or manifest["bankSha256"] != bank["bankSha256"]:
        raise ValueError("Current bank revision/hash differs from backup")
    target.parent.mkdir(parents=True, exist_ok=True)
    try:
        with sqlite3.connect(f"file:{source.resolve()}?mode=ro", uri=True) as source_db:
            with sqlite3.connect(target) as target_db:
                source_db.backup(target_db)
                if target_db.execute("PRAGMA integrity_check").fetchone()[0] != "ok":
                    raise ValueError("Restored SQLite failed integrity check")
                migrations = [row[0] for row in target_db.execute("SELECT name FROM app_migration ORDER BY name")]
                revisions = [row[0] for row in target_db.execute("SELECT DISTINCT revision FROM quiz_session ORDER BY revision")]
                if migrations != manifest["migrations"] or revisions != manifest["storedRevisions"]:
                    raise ValueError("Restored schema or stored revisions differ from backup")
    except Exception:
        target.unlink(missing_ok=True)
        raise
    print(f"Restored {target} with migrations {migrations} and revisions {revisions}")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("backup_dir", type=Path)
    parser.add_argument("target", type=Path)
    args = parser.parse_args()
    restore(args.backup_dir, args.target)


if __name__ == "__main__":
    main()
