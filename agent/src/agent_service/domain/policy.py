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
    turn_timeout_s: float = 60.0
    # A longer reply is cut off and answered as `provider_failed`.
    max_reply_chars: int = 12000
    # Target, not enforced: median searched reply within this many seconds.
    target_median_reply_s: float = 30.0
    max_search_queries_per_turn: int = 2
    max_pages_per_turn: int = 5
    model: str = "haiku"
    # Name of the file under prompts/ (debate.pt-BR.<version>.md).
    prompt_version: str = "v1"


DEFAULT_POLICY = Policy()
