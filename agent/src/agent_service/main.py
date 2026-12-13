"""Composition root: wires adapters to the domain."""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .adapters.cli.which_probe import WhichCliProbe
from .adapters.http.errors import install_error_handlers
from .adapters.http.health import router as health_router
from .adapters.http.request_id import RequestIdMiddleware
from .adapters.http.security import SecurityMiddleware
from .config import Settings
from .domain.access import AccessPolicy
from .ports.cli_probe import CliProbe


def create_app(settings: Settings | None = None, cli_probe: CliProbe | None = None) -> FastAPI:
    settings = settings or Settings()
    # The schema is exported by scripts/export_contract.py, never served.
    app = FastAPI(title="agent-service", docs_url=None, redoc_url=None, openapi_url=None)
    app.state.settings = settings
    app.state.cli_probe = cli_probe or WhichCliProbe(settings.claude_cli)
    install_error_handlers(app)
    app.include_router(health_router)

    # Added last = outermost: request id, then security, then CORS, then routing.
    app.add_middleware(
        CORSMiddleware,
        allow_origins=sorted(settings.origins),
        allow_methods=["GET", "POST", "OPTIONS"],
        allow_headers=["Content-Type", "X-Request-ID"],
        expose_headers=["X-Request-ID"],
    )
    app.add_middleware(SecurityMiddleware, policy=AccessPolicy(settings.origins))
    app.add_middleware(RequestIdMiddleware)
    return app
