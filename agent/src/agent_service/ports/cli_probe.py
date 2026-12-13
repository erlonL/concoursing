from typing import Protocol


class CliProbe(Protocol):
    def found(self) -> bool:
        """True when the configured Claude CLI executable exists."""
