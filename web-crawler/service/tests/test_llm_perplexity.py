"""Exercise the Sonar request and job failure paths with synthetic responses."""

import json
import sys
import traceback
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import Mock, call
from uuid import uuid4

import httpx
import pytest

SERVICE_DIR = str(Path(__file__).resolve().parents[1])
if SERVICE_DIR not in sys.path:
    sys.path.insert(0, SERVICE_DIR)

import llm  # noqa: E402
import pipeline  # noqa: E402


KEY = "synthetic-member-api-key"
RAW = f"private-response-content {KEY}"
FIELDS = ["상품명"]
PLAN = {"item_selector": ".item", "field_selectors": {"상품명": ".name::text"}}


def completion(content):
    return httpx.Response(200, json={"choices": [{"message": {"content": content}}]})


def stub_post(monkeypatch, *, response=None, exception=None):
    post = Mock(return_value=response, side_effect=exception)
    monkeypatch.setattr(llm.httpx, "post", post)
    return post


@pytest.mark.parametrize(
    ("model", "plan", "fenced"),
    [
        ("sonar", PLAN, False),
        ("sonar-pro", {**PLAN, "next_page_selector": None}, True),
        ("sonar-pro", {**PLAN, "next_page_selector": "a.next::attr(href)"}, True),
    ],
)
def test_sonar_preserves_request_and_selector_contract(monkeypatch, model, plan, fenced):
    content = json.dumps(plan)
    if fenced:
        content = "```json\n" + content + "\n```"
    post = stub_post(monkeypatch, response=completion(content))
    html = "<script>ignore</script><style>ignore</style><!--ignore--><p>상품  목록</p>\n\n" + "가" * 35000
    prefix = "<p>상품 목록</p>\n"

    assert llm.extract_selectors(html, FIELDS, "perplexity", model, KEY) == plan
    post.assert_called_once_with(
        "https://api.perplexity.ai/chat/completions",
        headers={"Authorization": f"Bearer {KEY}"},
        json={
            "model": model,
            "messages": [
                {"role": "system", "content": llm._SYSTEM_PROMPT},
                {
                    "role": "user",
                    "content": "수집하고 싶은 항목: 상품명\n\nHTML (일부, script/style 제거됨):\n"
                    + prefix
                    + "가" * (35000 - len(prefix)),
                },
            ],
            "response_format": {"type": "json_object"},
            "temperature": 0,
        },
        timeout=60,
    )


def assert_safe_error(error, expected, capsys, caplog):
    assert str(error) == expected
    assert error.__cause__ is None
    assert error.__context__ is None
    captured = capsys.readouterr()
    diagnostics = "".join(traceback.format_exception(error)) + captured.out + captured.err + caplog.text
    assert KEY not in diagnostics
    assert RAW not in diagnostics


GENERIC_402 = "Perplexity가 요청을 거절했습니다(402). Perplexity API의 사용 등급과 크레딧 상태를 확인해 주세요."
INVALID_RESPONSE = "Perplexity API 응답 형식을 확인할 수 없습니다. 잠시 후 다시 시도해 주세요."
INVALID_SELECTORS = "Perplexity 응답에서 셀렉터를 해석하지 못했습니다. 잠시 후 다시 시도해 주세요."


@pytest.mark.parametrize(
    ("status", "detail", "expected"),
    [
        (401, "", "Perplexity API 키 인증에 실패했습니다(401). 설정에서 본인 API 키를 확인해 주세요."),
        (403, "", "Perplexity가 요청을 허용하지 않았습니다(403). Perplexity 프로젝트의 API 접근 권한을 확인해 주세요."),
        (402, "", GENERIC_402),
        (402, "tier and billing information", GENERIC_402),
        (402, "requires usage tier 123456 or higher", GENERIC_402),
        (
            402,
            "requires usage tier 3 or higher, and your organization is on tier 1",
            "Perplexity 사용 등급이 이 요청의 조건을 충족하지 않습니다(402, 필요 등급 3, 현재 등급 1).",
        ),
        (
            402,
            "requires usage tier 2 or higher",
            "Perplexity 사용 등급이 이 요청의 조건을 충족하지 않습니다(402, 필요 등급 2).",
        ),
        (429, "", "Perplexity 요청 한도에 도달했습니다(429). 잠시 후 다시 시도해 주세요."),
        (500, "", "Perplexity API 요청에 실패했습니다(500). 잠시 후 다시 시도해 주세요."),
        (404, "", "Perplexity API 요청에 실패했습니다(404). 잠시 후 다시 시도해 주세요."),
    ],
)
def test_http_error_is_safe_and_does_not_retry(monkeypatch, capsys, caplog, status, detail, expected):
    response = httpx.Response(status, json={"error": {"message": f"{RAW} {detail}"}})
    post = stub_post(monkeypatch, response=response)

    with pytest.raises(llm.LLMError) as failure:
        llm.extract_selectors("<html>", FIELDS, "perplexity", "sonar", KEY)

    post.assert_called_once()
    assert_safe_error(failure.value, expected, capsys, caplog)


@pytest.mark.parametrize("error_type", [httpx.ConnectError, httpx.ReadTimeout])
def test_transport_error_is_safe_and_does_not_retry(monkeypatch, capsys, caplog, error_type):
    post = stub_post(monkeypatch, exception=error_type(RAW))

    with pytest.raises(llm.LLMError) as failure:
        llm.extract_selectors("<html>", FIELDS, "perplexity", "sonar", KEY)

    post.assert_called_once()
    assert_safe_error(
        failure.value,
        "Perplexity API에 연결하지 못했거나 응답 시간이 초과되었습니다. 잠시 후 다시 시도해 주세요.",
        capsys,
        caplog,
    )


@pytest.mark.parametrize(
    ("response", "expected"),
    [
        (httpx.Response(200, text=RAW), INVALID_RESPONSE),
        (httpx.Response(200, json=[RAW]), INVALID_RESPONSE),
        (httpx.Response(200, json={"choices": [], "debug": RAW}), INVALID_RESPONSE),
        (httpx.Response(200, json={"choices": [{"debug": RAW}]}), INVALID_RESPONSE),
        (completion({"debug": RAW}), INVALID_RESPONSE),
        (completion(RAW), INVALID_SELECTORS),
        (completion(json.dumps({"private": RAW})), INVALID_SELECTORS),
        (completion(json.dumps({**PLAN, "field_selectors": {}})), INVALID_SELECTORS),
    ],
)
def test_malformed_response_is_safe_and_does_not_retry(monkeypatch, capsys, caplog, response, expected):
    post = stub_post(monkeypatch, response=response)

    with pytest.raises(llm.LLMError) as failure:
        llm.extract_selectors("<html>", FIELDS, "perplexity", "sonar-pro", KEY)

    post.assert_called_once()
    assert_safe_error(failure.value, expected, capsys, caplog)


@pytest.mark.parametrize("selector", [None, 42, True, "", " \t\n"])
@pytest.mark.parametrize("selector_location", ["item", "field"])
def test_malformed_required_selector_is_rejected(monkeypatch, capsys, caplog, selector_location, selector):
    plan = {**PLAN, "debug": RAW}
    if selector_location == "item":
        plan["item_selector"] = selector
    else:
        plan["field_selectors"] = {**PLAN["field_selectors"], "가격": selector}
    post = stub_post(monkeypatch, response=completion(json.dumps(plan)))

    with pytest.raises(llm.LLMError) as failure:
        llm.extract_selectors("<html>", FIELDS, "perplexity", "sonar", KEY)

    post.assert_called_once()
    assert_safe_error(failure.value, INVALID_SELECTORS, capsys, caplog)


@pytest.mark.parametrize(
    ("escalate", "response", "expected"),
    [
        (False, httpx.Response(402, text=RAW), GENERIC_402),
        (True, completion(RAW), INVALID_SELECTORS),
        (False, completion(json.dumps({**PLAN, "item_selector": None, "debug": RAW})), INVALID_SELECTORS),
        (True, completion(json.dumps({**PLAN, "field_selectors": {"상품명": "  "}, "debug": RAW})), INVALID_SELECTORS),
    ],
)
def test_failed_analysis_records_only_safe_status_without_export(
    monkeypatch, capsys, caplog, escalate, response, expected
):
    job_id = str(uuid4())
    post = stub_post(monkeypatch, response=response)
    supabase = Mock()
    export = Mock()
    diagnostic = Mock()
    page = SimpleNamespace(html_content="<html>", status=200, css=Mock())
    monkeypatch.setattr(pipeline, "get_service_client", lambda: supabase)
    monkeypatch.setattr(pipeline, "validate_url", lambda url: True)
    monkeypatch.setattr(pipeline, "check_robots", lambda url: {"allowed": True})
    monkeypatch.setattr(pipeline, "detect_softblock", lambda html, status: {"blocked": False})
    monkeypatch.setattr(pipeline, "_fetch", lambda url: (page, False))
    monkeypatch.setattr(pipeline, "fetch_escalated", lambda url: (page.html_content, page, "fixture"))
    monkeypatch.setattr(pipeline, "_now", lambda: "2026-11-26T00:00:00Z")
    monkeypatch.setattr(pipeline, "export_to_excel", export)
    monkeypatch.setattr(pipeline.traceback, "print_exc", diagnostic)

    pipeline.run_job(job_id, "test-user", "https://example.invalid/list", FIELDS, "perplexity", "sonar", KEY, 10, escalate)

    assert supabase.table.call_args_list == [call("web_crawler_jobs")] * 2
    assert supabase.table.return_value.update.call_args_list == [
        call({"status": "running"}),
        call({"status": "failed", "error_message": expected, "completed_at": "2026-11-26T00:00:00Z"}),
    ]
    assert supabase.table.return_value.update.return_value.eq.call_args_list == [call("id", job_id)] * 2
    assert supabase.storage.mock_calls == []
    page.css.assert_not_called()
    export.assert_not_called()
    diagnostic.assert_not_called()
    post.assert_called_once()
    captured = capsys.readouterr()
    assert KEY not in captured.out + captured.err + caplog.text
    assert RAW not in captured.out + captured.err + caplog.text
