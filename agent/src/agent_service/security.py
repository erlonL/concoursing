import json
import uuid

from starlette.types import ASGIApp, Receive, Scope, Send

ALLOWED_HOSTS = frozenset({"127.0.0.1", "localhost", "[::1]"})
WRITE_METHODS = frozenset({"POST", "PUT", "PATCH", "DELETE"})


def host_only(value: str) -> str:
    """Strip the port from a Host header value."""
    if value.startswith("["):
        return value.split("]", 1)[0] + "]"
    return value.split(":", 1)[0]


class SecurityMiddleware:
    """Reject DNS-rebinding, foreign-origin and non-JSON write requests.

    Runs outside CORS so a rejected request never receives CORS headers.
    Requests with no Origin header (curl, tests) are allowed: browsers always
    send Origin on cross-site writes, so those are still covered.
    """

    def __init__(self, app: ASGIApp, origins: frozenset[str]) -> None:
        self.app = app
        self.origins = origins

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return
        headers = {k.decode("latin-1").lower(): v.decode("latin-1") for k, v in scope["headers"]}
        rejection = self._check(scope["method"], headers)
        if rejection is None:
            await self.app(scope, receive, send)
            return
        status, kind, message = rejection
        request_id = headers.get("x-request-id") or uuid.uuid4().hex
        body = json.dumps(
            {"error": {"kind": kind, "message": message, "request_id": request_id}}
        ).encode()
        await send(
            {
                "type": "http.response.start",
                "status": status,
                "headers": [
                    (b"content-type", b"application/json"),
                    (b"content-length", str(len(body)).encode()),
                    (b"x-request-id", request_id.encode()),
                ],
            }
        )
        await send({"type": "http.response.body", "body": body})

    def _check(self, method: str, headers: dict[str, str]) -> tuple[int, str, str] | None:
        if host_only(headers.get("host", "")).lower() not in ALLOWED_HOSTS:
            return 403, "forbidden_host", "Host not allowed"
        origin = headers.get("origin")
        if origin is not None and origin.rstrip("/") not in self.origins:
            return 403, "forbidden_origin", "Origin not allowed"
        if method in WRITE_METHODS:
            content_type = headers.get("content-type", "").split(";", 1)[0].strip().lower()
            if content_type != "application/json":
                return 415, "unsupported_media_type", "Content-Type must be application/json"
        return None
