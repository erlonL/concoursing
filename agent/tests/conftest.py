import json
import stat
import sys
from dataclasses import dataclass
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from agent_service.config import Settings
from agent_service.main import create_app

ORIGIN = "http://127.0.0.1:3001"


@pytest.fixture
def settings(tmp_path) -> Settings:
    return Settings(
        _env_file=None,
        allowed_origins=ORIGIN,
        var_dir=tmp_path / "var",
        claude_projects_dir=tmp_path / "claude-projects",
    )


@pytest.fixture
def client(settings: Settings) -> TestClient:
    app = create_app(settings)

    @app.post("/_echo")  # throwaway write route: no real write routes exist yet
    def echo() -> dict:
        return {"ok": True}

    return TestClient(app, base_url="http://127.0.0.1:8000")


@dataclass
class FakeClaude:
    executable: str
    log: Path
    projects: Path
    cwd: Path

    def calls(self) -> list[dict]:
        if not self.log.exists():
            return []
        return [json.loads(line) for line in self.log.read_text().splitlines()]


@pytest.fixture
def fake_claude(tmp_path, monkeypatch) -> FakeClaude:
    """A `claude` executable that records its calls and writes session files."""
    script = tmp_path / "bin" / "claude"
    script.parent.mkdir()
    source = Path(__file__).with_name("fake_claude.py").read_text()
    script.write_text(f"#!{sys.executable}\n{source}")
    script.chmod(script.stat().st_mode | stat.S_IEXEC)
    fake = FakeClaude(
        executable=str(script),
        log=tmp_path / "calls.jsonl",
        projects=tmp_path / "projects",
        cwd=tmp_path / "cwd",
    )
    monkeypatch.setenv("FAKE_CLAUDE_LOG", str(fake.log))
    monkeypatch.setenv("FAKE_CLAUDE_PROJECTS", str(fake.projects))
    monkeypatch.delenv("FAKE_CLAUDE_MODE", raising=False)
    return fake
