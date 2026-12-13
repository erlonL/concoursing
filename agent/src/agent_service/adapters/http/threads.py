"""`/v1` thread routes. Thin: the rules live in `application.chat` and the domain."""

from collections.abc import AsyncIterator

from fastapi import APIRouter, Request, Response
from starlette.responses import StreamingResponse

from agent_service.application.chat import ChatService
from agent_service.domain.stream import StreamEvent
from agent_service.domain.threads import MessageCreate, Thread, ThreadCreate

router = APIRouter(prefix="/v1")


def _service(request: Request) -> ChatService:
    return request.app.state.chat


def sse(event: StreamEvent) -> bytes:
    """One server-sent event. The JSON payload repeats the event name for typed clients."""
    return f"event: {event.event}\ndata: {event.model_dump_json()}\n\n".encode()


@router.post("/threads", response_model=Thread, responses={201: {"model": Thread}})
async def open_thread(body: ThreadCreate, request: Request, response: Response) -> Thread:
    thread, created = _service(request).open_thread(body)
    response.status_code = 201 if created else 200
    return thread


@router.get("/threads/{thread_id}", response_model=Thread)
async def get_thread(thread_id: str, request: Request) -> Thread:
    return _service(request).get_thread(thread_id)


@router.post(
    "/threads/{thread_id}/messages",
    response_class=StreamingResponse,
    responses={200: {"content": {"text/event-stream": {}}, "description": "StreamEvent"}},
)
async def send_message(thread_id: str, body: MessageCreate, request: Request) -> StreamingResponse:
    service = _service(request)
    # Raises before any byte is sent, so these failures are plain JSON errors.
    prepared = service.prepare(thread_id, body)
    request_id = request.scope.get("request_id", "")

    async def events() -> AsyncIterator[bytes]:
        async for event in service.stream(prepared, request_id):
            yield sse(event)

    return StreamingResponse(
        events(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-store", "X-Accel-Buffering": "no"},
    )
