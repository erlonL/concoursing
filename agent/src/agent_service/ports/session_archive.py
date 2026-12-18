from typing import Protocol


class SessionArchive(Protocol):
    """A raw copy of the provider's session file. Its format is internal to the provider,
    so it is stored and restored as-is and never parsed."""

    def archive(self, session_id: str) -> bool:
        """Copy the provider's session file into the archive. False when there is none."""

    def restore_if_missing(self, session_id: str) -> bool:
        """Put the archived copy back when the provider's file is gone.

        True when the provider's file exists afterwards.
        """

    def rollback(self, session_id: str) -> None:
        """Overwrite the provider's file with the archived copy, dropping a failed turn.

        Does nothing when no copy exists (the first turn failed; there is nothing to keep).
        """
