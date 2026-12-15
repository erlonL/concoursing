import asyncio
import dataclasses

import pytest

from agent_service.adapters.cli.claude_chat import ClaudeChat, build_argv, build_env, prompt_path
from agent_service.domain.errors import DomainError, ErrorKind
from agent_service.domain.policy import DEFAULT_POLICY
from agent_service.ports.chat import ReplyComplete

SESSION = "11111111-1111-4111-8111-111111111111"


def run(chat: ClaudeChat, prompt: str = "oi", *, first: bool = True) -> list:
    async def collect() -> list:
        return [x async for x in chat.reply(session_id=SESSION, prompt=prompt, first_message=first)]

    return asyncio.run(collect())


def failure(chat: ClaudeChat) -> DomainError:
    with pytest.raises(DomainError) as error:
        run(chat)
    return error.value


def test_first_turn_argv_has_only_web_tools_no_mcp_haiku_and_session_id(fake_claude):
    run(ClaudeChat(fake_claude.executable, fake_claude.cwd))
    (call,) = fake_claude.calls()
    argv = call["argv"]
    assert argv[argv.index("--model") + 1] == "haiku"
    assert argv[argv.index("--tools") + 1] == "WebSearch,WebFetch"
    assert argv[argv.index("--allowedTools") + 1] == "WebSearch,WebFetch"
    assert "--strict-mcp-config" in argv
    assert "--bare" not in argv
    assert argv[argv.index("--session-id") + 1] == SESSION
    assert "--resume" not in argv
    assert "stream-json" in argv and "--include-partial-messages" in argv
    assert argv[argv.index("--system-prompt-file") + 1] == str(prompt_path())
    assert call["cwd"] == str(fake_claude.cwd.resolve())


def test_later_turns_resume_the_session(fake_claude):
    run(ClaudeChat(fake_claude.executable, fake_claude.cwd), first=False)
    argv = fake_claude.calls()[0]["argv"]
    assert argv[argv.index("--resume") + 1] == SESSION
    assert "--session-id" not in argv


def test_prompt_goes_through_stdin_not_argv(fake_claude):
    run(ClaudeChat(fake_claude.executable, fake_claude.cwd), "segredo-no-stdin")
    (call,) = fake_claude.calls()
    assert call["stdin"] == "segredo-no-stdin"
    assert "segredo-no-stdin" not in call["argv"]


def test_api_key_is_stripped_from_the_child_env(fake_claude, monkeypatch):
    monkeypatch.setenv("ANTHROPIC_API_KEY", "sk-should-not-leak")
    run(ClaudeChat(fake_claude.executable, fake_claude.cwd))
    (call,) = fake_claude.calls()
    assert call["has_api_key"] is False
    assert call["auto_memory_off"] == "1"


def test_build_env_keeps_the_rest_of_the_environment():
    env = build_env({"ANTHROPIC_API_KEY": "k", "HOME": "/h", "PATH": "/bin"})
    assert env["HOME"] == "/h" and env["PATH"] == "/bin" and "ANTHROPIC_API_KEY" not in env


def test_build_argv_is_pure():
    assert build_argv("c", session_id="s", first_message=True)[-2:] == ["--session-id", "s"]
    assert build_argv("c", session_id="s", first_message=False)[-2:] == ["--resume", "s"]


def test_reply_streams_chunks_then_the_final_text(fake_claude):
    items = run(ClaudeChat(fake_claude.executable, fake_claude.cwd))
    assert "".join(i for i in items if isinstance(i, str)) == "Olá, mundo"
    assert items[-1] == ReplyComplete("Olá, mundo")


def test_missing_executable_is_cli_unavailable(tmp_path):
    error = failure(ClaudeChat(str(tmp_path / "no-such-claude"), tmp_path / "cwd"))
    assert error.kind is ErrorKind.CLI_UNAVAILABLE


def test_non_zero_exit_is_provider_failed(fake_claude, monkeypatch):
    monkeypatch.setenv("FAKE_CLAUDE_MODE", "exit1")
    assert failure(ClaudeChat(fake_claude.executable, fake_claude.cwd)).kind is (
        ErrorKind.PROVIDER_FAILED
    )


def test_error_result_is_provider_failed(fake_claude, monkeypatch):
    monkeypatch.setenv("FAKE_CLAUDE_MODE", "error_result")
    assert failure(ClaudeChat(fake_claude.executable, fake_claude.cwd)).kind is (
        ErrorKind.PROVIDER_FAILED
    )


@pytest.mark.parametrize("mode", ["badjson", "noresult"])
def test_broken_stream_is_provider_bad_stream(fake_claude, monkeypatch, mode):
    monkeypatch.setenv("FAKE_CLAUDE_MODE", mode)
    assert failure(ClaudeChat(fake_claude.executable, fake_claude.cwd)).kind is (
        ErrorKind.PROVIDER_BAD_STREAM
    )


def test_timeout_kills_the_process_and_is_timeout(fake_claude, monkeypatch):
    monkeypatch.setenv("FAKE_CLAUDE_MODE", "hang")
    policy = dataclasses.replace(DEFAULT_POLICY, turn_timeout_s=0.5)
    error = failure(ClaudeChat(fake_claude.executable, fake_claude.cwd, policy))
    assert error.kind is ErrorKind.TIMEOUT


def test_reply_over_the_size_limit_is_provider_failed(fake_claude, monkeypatch):
    monkeypatch.setenv("FAKE_CLAUDE_MODE", "long")
    policy = dataclasses.replace(DEFAULT_POLICY, max_reply_chars=8000)
    error = failure(ClaudeChat(fake_claude.executable, fake_claude.cwd, policy))
    assert error.kind is ErrorKind.PROVIDER_FAILED


def test_no_tools_policy_passes_empty_tools_and_no_allow_list():
    argv = build_argv(
        "claude",
        session_id=SESSION,
        first_message=True,
        policy=dataclasses.replace(DEFAULT_POLICY, tools=()),
    )
    assert argv[argv.index("--tools") + 1] == ""
    assert "--allowedTools" not in argv


def test_active_prompt_version_has_a_file():
    assert prompt_path().exists()
