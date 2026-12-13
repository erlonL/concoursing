from functools import cached_property

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

from .domain.access import parse_origins, require_loopback


class Settings(BaseSettings):
    """Environment parsing only. The rules live in `domain.access`."""

    model_config = SettingsConfigDict(env_prefix="AGENT_", env_file=".env", extra="ignore")

    host: str = "127.0.0.1"
    port: int = 8000
    # Comma-separated; kept as a string so env parsing needs no JSON.
    allowed_origins: str = "http://127.0.0.1:3001,http://localhost:3001"
    claude_cli: str = "claude"

    @field_validator("host")
    @classmethod
    def _loopback_only(cls, value: str) -> str:
        return require_loopback(value)

    @field_validator("allowed_origins")
    @classmethod
    def _origins_valid(cls, value: str) -> str:
        return ",".join(parse_origins(value))

    @cached_property
    def origins(self) -> frozenset[str]:
        return frozenset(o.rstrip("/") for o in self.allowed_origins.split(","))
