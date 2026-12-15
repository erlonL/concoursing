"""`ChatModel` on the local `claude` CLI, using the user's subscription.

Findings from running claude 2.1.346 (see issue #2):
- `--output-format stream-json` with `-p` requires `--verbose`.
- Text arrives as `stream_event` lines whose `event` is a `content_block_delta` carrying a
  `text_delta`; thinking deltas are ignored. The last line is `result` with `is_error`.
- `--session-id <uuid>` creates the session; `--resume <uuid>` appends to the same
  `<projects>/<cwd with non-alphanumerics as "-">/<uuid>.jsonl` and needs only the new message.
- The system prompt is sent on every turn so a new prompt version applies to old threads.
- `--setting-sources ""` keeps user settings and CLAUDE.md out; auto-memory is switched off by
  env. Not `--bare`: it disables the subscription login. `CLAUDE_CONFIG_DIR` is left alone.
- The prompt goes through stdin, never argv.
- `--tools WebSearch,WebFetch` plus `--allowedTools` with the same names lets Haiku search under
  `-p` with no permission prompt; nothing else (no files, no shell, no MCP) is available.
  A searching turn emits `tool_use` and `tool_result` lines; the final `result` is the answer.
"""

import asyncio
import contextlib
import json
import os
from collections.abc import AsyncIterator, Mapping
from pathlib import Path

from agent_service.domain.errors import DomainError, ErrorKind
from agent_service.domain.policy import DEFAULT_POLICY, Policy
from agent_service.ports.chat import ReplyComplete

PROMPTS = Path(__file__).resolve().parents[2] / "prompts"
# The `result` line repeats the whole reply, and `assistant` lines can carry long signatures.
_LINE_LIMIT = 4 * 1024 * 1024


def prompt_path(policy: Policy = DEFAULT_POLICY) -> Path:
    return PROMPTS / f"debate.pt-BR.{policy.prompt_version}.md"


def build_argv(
    executable: str, *, session_id: str, first_message: bool, policy: Policy = DEFAULT_POLICY
) -> list[str]:
    return [
        executable,
        "-p",
        "--model",
        policy.model,
        "--verbose",
        "--output-format",
        "stream-json",
        "--include-partial-messages",
        "--tools",
        ",".join(policy.tools),
        *(["--allowedTools", ",".join(policy.tools)] if policy.tools else []),
        "--strict-mcp-config",
        "--setting-sources",
        "",
        "--system-prompt-file",
        str(prompt_path(policy)),
        "--session-id" if first_message else "--resume",
        session_id,
    ]


def build_env(parent: Mapping[str, str]) -> dict[str, str]:
    """Never bill the API by accident: the subscription login is the only credential."""
    env = {k: v for k, v in parent.items() if k != "ANTHROPIC_API_KEY"}
    env["CLAUDE_CODE_DISABLE_AUTO_MEMORY"] = "1"
    return env


def text_delta(line: dict) -> str | None:
    if line.get("type") != "stream_event":
        return None
    event = line.get("event")
    if not isinstance(event, dict) or event.get("type") != "content_block_delta":
        return None
    delta = event.get("delta")
    if isinstance(delta, dict) and delta.get("type") == "text_delta":
        text = delta.get("text")
        return text if isinstance(text, str) else None
    return None


class ClaudeChat:
    def __init__(self, executable: str, cwd: Path, policy: Policy = DEFAULT_POLICY) -> None:
        self.executable = executable
        self.cwd = cwd
        self.policy = policy

    async def reply(
        self, *, session_id: str, prompt: str, first_message: bool
    ) -> AsyncIterator[str | ReplyComplete]:
        self.cwd.mkdir(parents=True, exist_ok=True)
        argv = build_argv(
            self.executable, session_id=session_id, first_message=first_message, policy=self.policy
        )
        try:
            process = await asyncio.create_subprocess_exec(
                *argv,
                stdin=asyncio.subprocess.PIPE,
                stdout=asyncio.subprocess.PIPE,
                stderr=asyncio.subprocess.DEVNULL,
                cwd=self.cwd,
                env=build_env(os.environ),
                limit=_LINE_LIMIT,
            )
        except OSError:
            raise DomainError(ErrorKind.CLI_UNAVAILABLE, "Claude CLI did not start") from None
        try:
            async for item in self._read(process, prompt):
                yield item
        finally:
            await _stop(process)

    async def _read(
        self, process: asyncio.subprocess.Process, prompt: str
    ) -> AsyncIterator[str | ReplyComplete]:
        loop = asyncio.get_running_loop()
        deadline = loop.time() + self.policy.turn_timeout_s
        assert process.stdin is not None and process.stdout is not None

        async def within_deadline[T](awaitable) -> T:
            try:
                return await asyncio.wait_for(awaitable, max(deadline - loop.time(), 0.001))
            except TimeoutError:
                raise DomainError(ErrorKind.TIMEOUT, "Claude CLI took too long") from None

        try:
            process.stdin.write(prompt.encode())
            await within_deadline(process.stdin.drain())
            process.stdin.close()
        except (BrokenPipeError, ConnectionResetError):
            pass  # the exit code below tells what went wrong

        sent = 0
        result: dict | None = None
        while True:
            try:
                raw = await within_deadline(process.stdout.readline())
            except ValueError:
                raise DomainError(ErrorKind.PROVIDER_BAD_STREAM, "Stream line too long") from None
            if not raw:
                break
            try:
                line = json.loads(raw)
            except json.JSONDecodeError:
                raise DomainError(ErrorKind.PROVIDER_BAD_STREAM, "Stream is not JSON") from None
            if not isinstance(line, dict):
                raise DomainError(ErrorKind.PROVIDER_BAD_STREAM, "Unexpected stream line")
            if line.get("type") == "result":
                result = line
                continue
            chunk = text_delta(line)
            if chunk:
                sent += len(chunk)
                if sent > self.policy.max_reply_chars:
                    raise DomainError(ErrorKind.PROVIDER_FAILED, "Reply is too long")
                yield chunk

        code = await within_deadline(process.wait())
        if code != 0:
            raise DomainError(ErrorKind.PROVIDER_FAILED, f"Claude CLI exited with code {code}")
        if result is None or not isinstance(result.get("result"), str):
            raise DomainError(ErrorKind.PROVIDER_BAD_STREAM, "Stream ended without a result")
        if result.get("is_error"):
            raise DomainError(ErrorKind.PROVIDER_FAILED, "Claude CLI reported an error")
        if len(result["result"]) > self.policy.max_reply_chars:
            raise DomainError(ErrorKind.PROVIDER_FAILED, "Reply is too long")
        yield ReplyComplete(result["result"])


async def _stop(process: asyncio.subprocess.Process) -> None:
    if process.returncode is None:
        with contextlib.suppress(ProcessLookupError):
            process.kill()
    with contextlib.suppress(Exception):
        await process.wait()
