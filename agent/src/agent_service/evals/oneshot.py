"""One stateless Haiku call through the same CLI setup the service uses (subscription login)."""

import os
import subprocess

from agent_service.adapters.cli.claude_chat import build_env
from agent_service.domain.policy import DEFAULT_POLICY


def ask(
    prompt: str, *, system: str, model: str = DEFAULT_POLICY.model, executable: str = "claude",
    timeout_s: float = 120,
) -> str:  # fmt: skip
    """Run `claude -p` once, with no tools, no saved session and no user settings."""
    argv = [
        executable, "-p", "--model", model, "--tools", "", "--strict-mcp-config",
        "--setting-sources", "", "--no-session-persistence", "--system-prompt", system,
    ]  # fmt: skip
    done = subprocess.run(
        argv, input=prompt, capture_output=True, text=True, timeout=timeout_s, check=False,
        env=build_env(os.environ),
    )  # fmt: skip
    if done.returncode != 0:
        raise RuntimeError(f"claude exited with {done.returncode}")
    return done.stdout.strip()
