def test_health_reports_cli_found(client, monkeypatch):
    monkeypatch.setattr("shutil.which", lambda name: "/usr/bin/claude")
    r = client.get("/health")
    assert r.status_code == 200
    assert r.json() == {"status": "ok", "claude_cli": {"found": True}}


def test_health_reports_cli_missing(client, monkeypatch):
    monkeypatch.setattr("shutil.which", lambda name: None)
    assert client.get("/health").json()["claude_cli"] == {"found": False}


def test_health_has_request_id(client):
    assert client.get("/health").headers["x-request-id"]
