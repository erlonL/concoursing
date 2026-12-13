"""`GET /health` response.

Hard rules:
- `status` is the literal "ok"; the client treats anything else as unavailable.
- `claude_cli.found` only says the executable exists on PATH. The path is never exposed.
  `false` means chat will answer `cli_unavailable`.
"""

from typing import Literal

from pydantic import BaseModel


class CliHealth(BaseModel):
    found: bool


class Health(BaseModel):
    status: Literal["ok"] = "ok"
    claude_cli: CliHealth
