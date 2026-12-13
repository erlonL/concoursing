import pytest
from pydantic import ValidationError

from agent_service.config import Settings


def make(**kw):
    return Settings(_env_file=None, **kw)


@pytest.mark.parametrize("host", ["0.0.0.0", "192.168.1.10", "example.com", "::"])
def test_non_loopback_host_rejected(host):
    with pytest.raises(ValidationError):
        make(host=host)


@pytest.mark.parametrize("host", ["127.0.0.1", "localhost", "::1"])
def test_loopback_host_accepted(host):
    assert make(host=host).host == host


def test_env_host_is_validated(monkeypatch):
    monkeypatch.setenv("AGENT_HOST", "0.0.0.0")
    with pytest.raises(ValidationError):
        Settings(_env_file=None)


@pytest.mark.parametrize("origins", ["", " , ", "*", "http://a.test,*"])
def test_bad_origins_rejected(origins):
    with pytest.raises(ValidationError):
        make(allowed_origins=origins)


def test_origins_parsed():
    s = make(allowed_origins="http://a.test, http://b.test/")
    assert s.origins == {"http://a.test", "http://b.test"}
