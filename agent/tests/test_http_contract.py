"""Every JSON error uses the envelope and carries the request id."""

from conftest import ORIGIN


def assert_envelope(response, kind, status):
    assert response.status_code == status
    error = response.json()["error"]
    assert error["kind"] == kind
    assert error["request_id"] == response.headers["x-request-id"]
    assert set(error) == {"kind", "message", "request_id"}


def test_unknown_route_is_not_found_envelope(client):
    assert_envelope(client.get("/nope"), "not_found", 404)


def test_wrong_method_is_405_envelope(client):
    assert_envelope(client.post("/health", json={}), "method_not_allowed", 405)


def test_client_request_id_is_kept(client):
    response = client.get("/nope", headers={"X-Request-ID": "abc"})
    assert response.headers["x-request-id"] == "abc"
    assert response.json()["error"]["request_id"] == "abc"


def test_validation_failure_is_invalid_request_envelope(client):
    @client.app.post("/_typed")
    def typed(count: int) -> dict:
        return {"count": count}

    response = client.post("/_typed?count=x", json={})
    assert_envelope(response, "invalid_request", 422)


def test_unexpected_failure_is_internal_envelope(settings):
    from fastapi.testclient import TestClient

    from agent_service.main import create_app

    app = create_app(settings)

    @app.get("/_boom")
    def boom() -> dict:
        raise RuntimeError("secret detail")

    response = TestClient(app, base_url="http://127.0.0.1:8000", raise_server_exceptions=False).get(
        "/_boom"
    )
    assert_envelope(response, "internal", 500)
    assert "secret detail" not in response.text


def test_rejections_carry_request_id_without_cors(client):
    response = client.get("/health", headers={"Origin": "https://evil.test"})
    assert_envelope(response, "forbidden_origin", 403)
    assert "access-control-allow-origin" not in response.headers


def test_allowed_origin_still_works(client):
    response = client.get("/health", headers={"Origin": ORIGIN})
    assert response.status_code == 200
