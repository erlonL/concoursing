from conftest import ORIGIN


def test_allowed_origin_gets_cors_headers(client):
    r = client.get("/health", headers={"Origin": ORIGIN})
    assert r.status_code == 200
    assert r.headers["access-control-allow-origin"] == ORIGIN


def test_wrong_origin_rejected(client):
    r = client.get("/health", headers={"Origin": "https://evil.example"})
    assert r.status_code == 403
    assert r.json()["error"]["kind"] == "forbidden_origin"
    assert "access-control-allow-origin" not in r.headers


def test_pages_origin_rejected(client):
    r = client.get("/health", headers={"Origin": "https://erlonl.github.io"})
    assert r.status_code == 403


def test_preflight_with_wrong_origin_rejected(client):
    r = client.options(
        "/_echo",
        headers={"Origin": "https://evil.example", "Access-Control-Request-Method": "POST"},
    )
    assert r.status_code == 403


def test_preflight_with_allowed_origin(client):
    r = client.options(
        "/_echo",
        headers={
            "Origin": ORIGIN,
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "content-type",
        },
    )
    assert r.status_code == 200
    assert r.headers["access-control-allow-origin"] == ORIGIN


def test_wrong_host_rejected(client):
    r = client.get("/health", headers={"Host": "evil.example"})
    assert r.status_code == 403
    assert r.json()["error"]["kind"] == "forbidden_host"


def test_localhost_host_allowed(client):
    assert client.get("/health", headers={"Host": "localhost:8000"}).status_code == 200


def test_non_json_write_rejected(client):
    r = client.post("/_echo", content="x", headers={"Content-Type": "text/plain"})
    assert r.status_code == 415
    assert r.json()["error"]["kind"] == "unsupported_media_type"


def test_form_write_rejected(client):
    r = client.post("/_echo", data={"a": "b"})
    assert r.status_code == 415


def test_missing_content_type_write_rejected(client):
    assert client.post("/_echo", content=b"").status_code == 415


def test_json_write_passes(client):
    r = client.post("/_echo", json={}, headers={"Origin": ORIGIN})
    assert r.status_code == 200


def test_rejection_carries_request_id(client):
    r = client.get("/health", headers={"Host": "evil.example"})
    assert r.headers["x-request-id"] == r.json()["error"]["request_id"]
