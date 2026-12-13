import pytest
from fastapi.testclient import TestClient

from agent_service.config import Settings
from agent_service.main import create_app

ORIGIN = "http://127.0.0.1:3001"


@pytest.fixture
def settings() -> Settings:
    return Settings(_env_file=None, allowed_origins=ORIGIN)


@pytest.fixture
def client(settings: Settings) -> TestClient:
    app = create_app(settings)

    @app.post("/_echo")  # throwaway write route: no real write routes exist yet
    def echo() -> dict:
        return {"ok": True}

    return TestClient(app, base_url="http://127.0.0.1:8000")
