"""Composition root: wires adapters to the domain."""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .adapters.cli.claude_chat import ClaudeChat
from .adapters.cli.session_archive import FileSessionArchive
from .adapters.cli.which_probe import WhichCliProbe
from .adapters.http.errors import install_error_handlers
from .adapters.http.health import router as health_router
from .adapters.http.request_id import RequestIdMiddleware
from .adapters.http.security import SecurityMiddleware
from .adapters.http.threads import router as threads_router
from .adapters.sqlite.db import connect
from .adapters.sqlite.threads import SqliteThreads
from .application.chat import ChatService
from .config import Settings
from .domain.access import AccessPolicy
from .ports.chat import ChatModel
from .ports.cli_probe import CliProbe
from .ports.session_archive import SessionArchive
from .ports.threads import ThreadRepository


def create_app(
    settings: Settings | None = None,
    cli_probe: CliProbe | None = None,
    *,
    threads: ThreadRepository | None = None,
    model: ChatModel | None = None,
    archive: SessionArchive | None = None,
) -> FastAPI:
    """Every adapter can be replaced, so tests run with fakes and a temp directory."""
    settings = settings or Settings()
    # The schema is exported by scripts/export_contract.py, never served.
    app = FastAPI(title="agent-service", docs_url=None, redoc_url=None, openapi_url=None)
    app.state.settings = settings
    app.state.cli_probe = cli_probe or WhichCliProbe(settings.claude_cli)
    app.state.chat = ChatService(
        threads=threads or SqliteThreads(connect(settings.db_path)),
        model=model or ClaudeChat(settings.claude_cli, settings.claude_cwd),
        archive=archive
        or FileSessionArchive(
            claude_projects=settings.claude_projects_dir,
            cwd=settings.claude_cwd,
            archive_dir=settings.archive_dir,
        ),
        cli_probe=app.state.cli_probe,
    )
    install_error_handlers(app)
    app.include_router(health_router)
    app.include_router(threads_router)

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
