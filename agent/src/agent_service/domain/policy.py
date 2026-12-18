"""Soft rules: tunable non-functional requirements.

Changing a value here is a product decision, not a contract break. Intent that code
cannot enforce (latency targets, privacy of logs) is described in docs/agent-nfr.md.
"""

from dataclasses import dataclass


@dataclass(frozen=True)
class Policy:
    max_message_chars: int = 4000
    max_idempotency_key_chars: int = 64
    # Mirrored by the app as HEALTH_TIMEOUT_MS (app/src/lib/agent-client.ts).
    health_timeout_s: float = 1.5
    # A turn that searches the web needs more room than one that only answers.
    turn_timeout_s: float = 120.0
    # A longer reply is cut off and answered as `provider_failed`.
    max_reply_chars: int = 12000
    # Target, not enforced: median searched reply within this many seconds.
    target_median_reply_s: float = 30.0
    max_search_queries_per_turn: int = 2
    max_pages_per_turn: int = 5
    model: str = "haiku"
    # Claude Code's own web tools, the only tools the tutor gets. Swapped for our own search later.
    tools: tuple[str, ...] = ("WebSearch", "WebFetch")
    # Name of the file under prompts/ (debate.pt-BR.<version>.md).
    prompt_version: str = "v4"


DEFAULT_POLICY = Policy()
