import pytest

from agent_service.domain.access import AccessPolicy, parse_origins, require_loopback
from agent_service.domain.errors import ErrorKind

POLICY = AccessPolicy(frozenset({"http://127.0.0.1:3001"}))


def check(host="127.0.0.1:8000", origin=None, method="GET", content_type=""):
    return POLICY.check(host=host, origin=origin, method=method, content_type=content_type)


@pytest.mark.parametrize("host", ["127.0.0.1:8000", "localhost", "LOCALHOST:1", "[::1]:8000"])
def test_loopback_hosts_pass(host):
    assert check(host=host) is None


@pytest.mark.parametrize("host", ["evil.test", "10.0.0.1:8000", "", "127.0.0.1.evil.test"])
def test_foreign_hosts_are_rejected(host):
    assert check(host=host).kind is ErrorKind.FORBIDDEN_HOST


def test_missing_origin_passes_and_foreign_origin_fails():
    assert check(origin=None) is None
    assert check(origin="http://127.0.0.1:3001/") is None
    assert check(origin="https://evil.test").kind is ErrorKind.FORBIDDEN_ORIGIN


@pytest.mark.parametrize("method", ["POST", "PUT", "PATCH", "DELETE"])
def test_writes_need_json(method):
    assert check(method=method, content_type="text/plain").kind is ErrorKind.UNSUPPORTED_MEDIA_TYPE
    assert check(method=method, content_type="application/json; charset=utf-8") is None


def test_reads_do_not_need_content_type():
    assert check(method="GET", content_type="") is None


@pytest.mark.parametrize("host", ["0.0.0.0", "192.168.1.10", "example.com", "::"])
def test_non_loopback_host_blocks_startup(host):
    with pytest.raises(ValueError):
        require_loopback(host)


@pytest.mark.parametrize("raw", ["", " , ", "*", "http://a.test,*"])
def test_bad_origin_lists_are_rejected(raw):
    with pytest.raises(ValueError):
        parse_origins(raw)
