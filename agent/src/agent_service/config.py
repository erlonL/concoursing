import ipaddress
import shutil
from functools import cached_property

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

LOOPBACK_HOSTS = frozenset({"127.0.0.1", "localhost", "::1"})


class ConfigError(ValueError):
    """Startup settings are unsafe or invalid."""


def is_loopback(host: str) -> bool:
    if host.lower() == "localhost":
        return True
    try:
        return ipaddress.ip_address(host.strip("[]")).is_loopback
    except ValueError:
        return False


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_prefix="AGENT_", env_file=".env", extra="ignore")

    host: str = "127.0.0.1"
    port: int = 8000
    # Comma-separated; kept as a string so env parsing needs no JSON.
    allowed_origins: str = "http://127.0.0.1:3001,http://localhost:3001"
    claude_cli: str = "claude"

    @field_validator("host")
    @classmethod
    def _loopback_only(cls, value: str) -> str:
        if not is_loopback(value):
            raise ValueError(f"host must be a loopback address, got {value!r}")
        return value

    @field_validator("allowed_origins")
    @classmethod
    def _origins_valid(cls, value: str) -> str:
        origins = [o.strip() for o in value.split(",") if o.strip()]
        if not origins:
            raise ValueError("allowed_origins must list at least one origin")
        if "*" in origins:
            raise ValueError("allowed_origins must not contain '*'")
        return ",".join(origins)

    @cached_property
    def origins(self) -> frozenset[str]:
        return frozenset(o.rstrip("/") for o in self.allowed_origins.split(","))

    def claude_cli_found(self) -> bool:
        return shutil.which(self.claude_cli) is not None
