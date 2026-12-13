"""Write contract/openapi.json from the code.

The Pydantic models and the error table are the source of truth; this file is derived.
Models with no route yet (/v1 threads and messages) are merged into components.schemas
so the app can generate types for them.

    uv run python scripts/export_contract.py          # rewrite
    uv run python scripts/export_contract.py --check  # exit 1 when stale
"""

import json
import sys
import tempfile
from pathlib import Path

from pydantic import TypeAdapter

from agent_service.config import Settings
from agent_service.domain.errors import HTTP_STATUS, ErrorEnvelope
from agent_service.domain.stream import StreamEvent
from agent_service.domain.threads import (
    KeyContext,
    MessageCreate,
    Thread,
    ThreadCreate,
    Turn,
)
from agent_service.main import create_app

TARGET = Path(__file__).parent.parent / "contract" / "openapi.json"
REF_PREFIX = "#/components/schemas/"


def build() -> dict:
    with tempfile.TemporaryDirectory() as scratch:  # the app opens its database on creation
        schema = create_app(Settings(_env_file=None, var_dir=Path(scratch))).openapi()
    schemas = schema.setdefault("components", {}).setdefault("schemas", {})
    models = [ErrorEnvelope, ThreadCreate, Thread, Turn, KeyContext, MessageCreate]
    for model in models:
        _merge(schemas, model.model_json_schema(ref_template=REF_PREFIX + "{model}"))
    event = TypeAdapter(StreamEvent).json_schema(ref_template=REF_PREFIX + "{model}")
    _merge(schemas, event)
    schemas["StreamEvent"] = {k: v for k, v in event.items() if k != "$defs"}
    schema["x-error-status"] = {kind.value: status for kind, status in HTTP_STATUS.items()}
    return schema


def _merge(schemas: dict, model_schema: dict) -> None:
    defs = model_schema.pop("$defs", {})
    schemas.update(defs)
    if "title" in model_schema and "properties" in model_schema:
        schemas[model_schema["title"]] = model_schema


def render() -> str:
    return json.dumps(build(), indent=2, sort_keys=True, ensure_ascii=False) + "\n"


def main() -> int:
    text = render()
    if "--check" in sys.argv:
        if not TARGET.exists() or TARGET.read_text() != text:
            print("contract/openapi.json is stale; run scripts/export_contract.py", file=sys.stderr)
            return 1
        return 0
    TARGET.parent.mkdir(exist_ok=True)
    TARGET.write_text(text)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
