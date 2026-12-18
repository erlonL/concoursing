"""A stand-in for the `claude` CLI, driven by environment variables.

FAKE_CLAUDE_LOG       file where each call appends {argv, cwd, stdin, has_api_key} as JSON
FAKE_CLAUDE_PROJECTS  folder standing in for ~/.claude/projects (session files are written)
FAKE_CLAUDE_MODE      ok (default) | exit1 | hang | badjson | noresult | error_result | long
FAKE_CLAUDE_REPLY     reply text for `ok` (default "Olá, mundo")
"""

import json
import os
import re
import sys
import time
from pathlib import Path

argv = sys.argv[1:]
stdin = sys.stdin.read()
session_id = argv[max(argv.index(f), 0) + 1] if (f := "--session-id") in argv else None
if "--resume" in argv:
    session_id = argv[argv.index("--resume") + 1]

with open(os.environ["FAKE_CLAUDE_LOG"], "a") as log:
    log.write(
        json.dumps(
            {
                "argv": argv,
                "cwd": os.getcwd(),
                "stdin": stdin,
                "has_api_key": "ANTHROPIC_API_KEY" in os.environ,
                "auto_memory_off": os.environ.get("CLAUDE_CODE_DISABLE_AUTO_MEMORY"),
            }
        )
        + "\n"
    )

mode = os.environ.get("FAKE_CLAUDE_MODE", "ok")
reply = os.environ.get("FAKE_CLAUDE_REPLY", "Olá, mundo")


def emit(obj: dict) -> None:
    print(json.dumps(obj), flush=True)


def delta(text: str) -> dict:
    return {
        "type": "stream_event",
        "event": {"type": "content_block_delta", "delta": {"type": "text_delta", "text": text}},
    }


folder = Path(os.environ["FAKE_CLAUDE_PROJECTS"]) / re.sub(r"[^A-Za-z0-9]", "-", os.getcwd())
folder.mkdir(parents=True, exist_ok=True)
with open(folder / f"{session_id}.jsonl", "a") as session:
    session.write(json.dumps({"user": stdin, "assistant": reply}) + "\n")

emit({"type": "system", "subtype": "init", "session_id": session_id})
if mode == "exit1":
    sys.exit(1)
if mode == "hang":
    time.sleep(60)
if mode == "badjson":
    print("this is not json", flush=True)
    sys.exit(0)
emit(
    {
        "type": "stream_event",
        "event": {
            "type": "content_block_delta",
            "delta": {"type": "thinking_delta", "thinking": ""},
        },
    }
)
if mode == "long":
    for _ in range(5):
        emit(delta("x" * 5000))
    sys.exit(0)
midpoint = len(reply) // 2
emit(delta(reply[:midpoint]))
emit(delta(reply[midpoint:]))
if mode == "noresult":
    sys.exit(0)
emit(
    {
        "type": "result",
        "subtype": "success",
        "is_error": mode == "error_result",
        "session_id": session_id,
        "result": reply,
    }
)
