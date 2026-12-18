from agent_service.domain.errors import HTTP_STATUS, DomainError, ErrorEnvelope, ErrorKind


def test_every_error_kind_has_one_http_status():
    assert set(HTTP_STATUS) == set(ErrorKind)


def test_agent_unavailable_is_client_only():
    assert "agent_unavailable" not in {k.value for k in ErrorKind}


def test_status_table_matches_the_contract():
    assert {k.value: v for k, v in HTTP_STATUS.items()} == {
        "forbidden_host": 403,
        "forbidden_origin": 403,
        "unsupported_media_type": 415,
        "invalid_context": 422,
        "invalid_request": 422,
        "not_found": 404,
        "method_not_allowed": 405,
        "idempotency_conflict": 409,
        "thread_busy": 409,
        "cli_unavailable": 503,
        "timeout": 504,
        "provider_failed": 502,
        "provider_bad_stream": 502,
        "limit_reached": 429,
        "internal": 500,
    }


def test_domain_error_exposes_status():
    assert DomainError(ErrorKind.THREAD_BUSY, "x").status == 409


def test_envelope_shape():
    body = ErrorEnvelope.of(ErrorKind.NOT_FOUND, "m", "rid").model_dump(mode="json")
    assert body == {"error": {"kind": "not_found", "message": "m", "request_id": "rid"}}
