"""Who may talk to the agent.

Hard rules:
- The service listens on loopback only; any other host blocks startup.
- `Host` (without port) must be 127.0.0.1, localhost or [::1] (DNS-rebinding guard).
- `Origin`, when present, must be in the configured list. No `Origin` passes.
- The origin list is never empty and never contains `*`.
- Write methods require `Content-Type: application/json`, which forces a CORS preflight.
"""

import ipaddress
from dataclasses import dataclass

from .errors import DomainError, ErrorKind

ALLOWED_HOSTS = frozenset({"127.0.0.1", "localhost", "[::1]"})
WRITE_METHODS = frozenset({"POST", "PUT", "PATCH", "DELETE"})


def is_loopback(host: str) -> bool:
    if host.lower() == "localhost":
        return True
    try:
        return ipaddress.ip_address(host.strip("[]")).is_loopback
    except ValueError:
        return False


def require_loopback(host: str) -> str:
    if not is_loopback(host):
        raise ValueError(f"host must be a loopback address, got {host!r}")
    return host


def parse_origins(raw: str) -> list[str]:
    """Split a comma-separated origin list and enforce its invariants."""
    origins = [o.strip() for o in raw.split(",") if o.strip()]
    if not origins:
        raise ValueError("allowed_origins must list at least one origin")
    if "*" in origins:
        raise ValueError("allowed_origins must not contain '*'")
    return origins


def host_only(value: str) -> str:
    """Strip the port from a Host header value."""
    if value.startswith("["):
        return value.split("]", 1)[0] + "]"
    return value.split(":", 1)[0]


@dataclass(frozen=True)
class AccessPolicy:
    origins: frozenset[str]

    def check(
        self, *, host: str, origin: str | None, method: str, content_type: str
    ) -> DomainError | None:
        if host_only(host).lower() not in ALLOWED_HOSTS:
            return DomainError(ErrorKind.FORBIDDEN_HOST, "Host not allowed")
        if origin is not None and origin.rstrip("/") not in self.origins:
            return DomainError(ErrorKind.FORBIDDEN_ORIGIN, "Origin not allowed")
        if method in WRITE_METHODS:
            media_type = content_type.split(";", 1)[0].strip().lower()
            if media_type != "application/json":
                return DomainError(
                    ErrorKind.UNSUPPORTED_MEDIA_TYPE, "Content-Type must be application/json"
                )
        return None
