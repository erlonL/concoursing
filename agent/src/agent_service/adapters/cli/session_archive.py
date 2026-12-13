import os
import re
import shutil
import tempfile
from pathlib import Path


def encode_cwd(cwd: Path) -> str:
    """Claude Code names a project folder after its working directory (non-alphanumerics → "-")."""
    return re.sub(r"[^A-Za-z0-9]", "-", str(cwd.resolve()))


class FileSessionArchive:
    def __init__(self, *, claude_projects: Path, cwd: Path, archive_dir: Path) -> None:
        self.projects = claude_projects
        self.cwd = cwd
        self.archive_dir = archive_dir

    def _live(self, session_id: str) -> Path:
        return self.projects / encode_cwd(self.cwd) / f"{session_id}.jsonl"

    def _archived(self, session_id: str) -> Path:
        return self.archive_dir / f"{session_id}.jsonl"

    def archive(self, session_id: str) -> bool:
        source = self._live(session_id)
        if not source.is_file():
            return False
        _atomic_copy(source, self._archived(session_id))
        return True

    def restore_if_missing(self, session_id: str) -> bool:
        target = self._live(session_id)
        if target.is_file():
            return True
        source = self._archived(session_id)
        if not source.is_file():
            return False
        _atomic_copy(source, target)
        return True


    def rollback(self, session_id: str) -> None:
        source = self._archived(session_id)
        if source.is_file():
            _atomic_copy(source, self._live(session_id))


def _atomic_copy(source: Path, target: Path) -> None:
    target.parent.mkdir(parents=True, exist_ok=True)
    handle, temp_name = tempfile.mkstemp(dir=target.parent, suffix=".tmp")
    try:
        with os.fdopen(handle, "wb") as temp, source.open("rb") as origin:
            shutil.copyfileobj(origin, temp)
        os.replace(temp_name, target)
    except BaseException:
        Path(temp_name).unlink(missing_ok=True)
        raise
