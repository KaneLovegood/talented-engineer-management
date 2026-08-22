from unittest.mock import Mock, patch

import requests

from src.adapters.http_gateway import RequestsBackendGateway


def test_acquire_returns_none_without_parsing_an_empty_success_response(capsys):
    response = Mock()
    response.status_code = 201
    response.content = b""
    response.raise_for_status.return_value = None
    response.json.side_effect = requests.exceptions.JSONDecodeError("Expecting value", "", 0)

    gateway = RequestsBackendGateway("http://backend.test", "worker-1")

    with patch("src.adapters.http_gateway.requests.post", return_value=response):
        assert gateway.acquire_job() is None

    response.json.assert_not_called()
    assert capsys.readouterr().out == ""
