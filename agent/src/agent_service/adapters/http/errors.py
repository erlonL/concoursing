"""Turn domain errors and framework failures into the error envelope."""

from fastapi import FastAPI
from fastapi.exceptions import RequestValidationError
from starlette.exceptions import HTTPException as StarletteHTTPException
from starlette.requests import Request
from starlette.responses import JSONResponse

from agent_service.domain.errors import HTTP_STATUS, DomainError, ErrorEnvelope, ErrorKind

_KIND_BY_STATUS = {404: ErrorKind.NOT_FOUND, 405: ErrorKind.METHOD_NOT_ALLOWED}


def error_response(kind: ErrorKind, message: str, request_id: str) -> JSONResponse:
    body = ErrorEnvelope.of(kind, message, request_id).model_dump(mode="json")
    return JSONResponse(body, status_code=HTTP_STATUS[kind], headers={"X-Request-ID": request_id})


def _rid(request: Request) -> str:
    return request.scope.get("request_id", "")


def install_error_handlers(app: FastAPI) -> None:
    @app.exception_handler(DomainError)
    async def domain_error(request: Request, exc: DomainError) -> JSONResponse:
        return error_response(exc.kind, exc.message, _rid(request))

    @app.exception_handler(StarletteHTTPException)
    async def http_error(request: Request, exc: StarletteHTTPException) -> JSONResponse:
        kind = _KIND_BY_STATUS.get(exc.status_code, ErrorKind.INTERNAL)
        return error_response(kind, str(exc.detail), _rid(request))

    @app.exception_handler(RequestValidationError)
    async def validation_error(request: Request, exc: RequestValidationError) -> JSONResponse:
        return error_response(ErrorKind.INVALID_REQUEST, "Request validation failed", _rid(request))

    @app.exception_handler(Exception)
    async def unexpected(request: Request, exc: Exception) -> JSONResponse:
        return error_response(ErrorKind.INTERNAL, "Unexpected failure", _rid(request))
