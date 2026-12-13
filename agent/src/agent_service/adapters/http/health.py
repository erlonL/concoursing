from fastapi import APIRouter, Request

from agent_service.domain.health import CliHealth, Health

router = APIRouter()


@router.get("/health", response_model=Health)
def health(request: Request) -> Health:
    probe = request.app.state.cli_probe
    return Health(claude_cli=CliHealth(found=probe.found()))
