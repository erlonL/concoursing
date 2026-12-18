import asyncio

import pytest

from agent_service.adapters.cli.claude_chat import ClaudeChat
from agent_service.adapters.cli.session_archive import FileSessionArchive, encode_cwd

SESSION = "22222222-2222-4222-8222-222222222222"


@pytest.fixture
def archive(fake_claude, tmp_path) -> FileSessionArchive:
    return FileSessionArchive(
        claude_projects=fake_claude.projects, cwd=fake_claude.cwd, archive_dir=tmp_path / "archive"
    )


def turn(fake_claude, *, first: bool) -> None:
    chat = ClaudeChat(fake_claude.executable, fake_claude.cwd)

    async def go() -> None:
        async for _ in chat.reply(session_id=SESSION, prompt="oi", first_message=first):
            pass

    asyncio.run(go())


def live(fake_claude):
    return fake_claude.projects / encode_cwd(fake_claude.cwd) / f"{SESSION}.jsonl"


def test_cwd_encoding_replaces_non_alphanumerics(tmp_path):
    assert encode_cwd(tmp_path / "a.b_c").endswith("-a-b-c")
    assert "/" not in encode_cwd(tmp_path)


def test_nothing_to_archive_before_the_first_turn(archive):
    assert archive.archive(SESSION) is False


def test_archive_copy_matches_claudes_file_after_each_turn(fake_claude, archive):
    turn(fake_claude, first=True)
    assert archive.archive(SESSION)
    archived = archive._archived(SESSION)
    assert archived.read_bytes() == live(fake_claude).read_bytes()
    turn(fake_claude, first=False)
    assert archived.read_bytes() != live(fake_claude).read_bytes()
    archive.archive(SESSION)
    assert archived.read_bytes() == live(fake_claude).read_bytes()


def test_restore_puts_back_a_deleted_session_file(fake_claude, archive):
    turn(fake_claude, first=True)
    archive.archive(SESSION)
    original = live(fake_claude).read_bytes()
    live(fake_claude).unlink()
    assert archive.restore_if_missing(SESSION) is True
    assert live(fake_claude).read_bytes() == original


def test_restore_never_overwrites_an_existing_file(fake_claude, archive):
    turn(fake_claude, first=True)
    archive.archive(SESSION)
    turn(fake_claude, first=False)  # live is now newer than the archive
    newer = live(fake_claude).read_bytes()
    assert archive.restore_if_missing(SESSION) is True
    assert live(fake_claude).read_bytes() == newer


def test_restore_without_any_copy_reports_false(archive):
    assert archive.restore_if_missing(SESSION) is False


def test_no_temp_files_are_left_behind(fake_claude, archive):
    turn(fake_claude, first=True)
    archive.archive(SESSION)
    assert [p.name for p in archive.archive_dir.iterdir()] == [f"{SESSION}.jsonl"]


def test_rollback_drops_what_a_failed_turn_wrote(fake_claude, archive):
    turn(fake_claude, first=True)
    archive.archive(SESSION)
    good = live(fake_claude).read_bytes()
    turn(fake_claude, first=False)  # a turn that will be treated as failed
    archive.rollback(SESSION)
    assert live(fake_claude).read_bytes() == good


def test_rollback_without_a_copy_does_nothing(fake_claude, archive):
    turn(fake_claude, first=True)
    archive.rollback(SESSION)
    assert live(fake_claude).is_file()
