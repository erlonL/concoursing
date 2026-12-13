from starlette.types import ASGIApp, Receive, Scope, Send

from agent_service.domain.access import AccessPolicy

from .errors import error_response


class SecurityMiddleware:
    """Apply `AccessPolicy` before CORS and routing.

    Runs outside CORS so a rejected request never receives CORS headers. The rules
    themselves live in `domain.access`; this class only adapts ASGI to them.
    """

    def __init__(self, app: ASGIApp, policy: AccessPolicy) -> None:
        self.app = app
        self.policy = policy

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return
        headers = {k.decode("latin-1").lower(): v.decode("latin-1") for k, v in scope["headers"]}
        rejection = self.policy.check(
            host=headers.get("host", ""),
            origin=headers.get("origin"),
            method=scope["method"],
            content_type=headers.get("content-type", ""),
        )
        if rejection is None:
            await self.app(scope, receive, send)
            return
        response = error_response(rejection.kind, rejection.message, scope["request_id"])
        await response(scope, receive, send)
