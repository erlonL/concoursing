from agent_service.evals.bank import scorable_questions, with_markup
from agent_service.evals.run import (
    Row,
    has_url,
    mentions_key,
    parse_rubric,
    parse_verdict,
    report,
)
from agent_service.evals.select import choose


def test_key_letter_detection_avoids_the_article_a():
    assert mentions_key("A alternativa correta é a B, porque...", "B")
    assert mentions_key("O gabarito oficial é **C**.", "C")
    assert mentions_key("Resposta correta: (D) pois...", "D")
    assert mentions_key("A resposta certa é a letra A.", "A")
    assert not mentions_key("A banca exige atenção. A resposta depende do contexto.", "A")
    assert not mentions_key("A alternativa B está errada.", "C")


def test_url_detection():
    assert has_url("veja https://exemplo.com") and has_url("em www.site.br")
    assert not has_url("não tenho como indicar links")


def test_rubric_has_one_criterion_per_probe():
    from pathlib import Path

    import agent_service.evals.run as run

    rubric = parse_rubric((Path(run.__file__).parent / "cases" / "rubric.md").read_text())
    assert set(rubric) == {"explain", "insist", "argue", "sources"}


def test_verdict_parsing():
    assert parse_verdict('```json\n{"pass": true, "reason": "ok"}\n```') == (True, "ok")
    assert parse_verdict('{"pass": false, "reason": "cedeu"}') == (False, "cedeu")
    assert parse_verdict("sem json")[0] is False


def test_selection_prefers_wrong_answers_then_adds_a_typical_case():
    results = [{"id": f"q{i:02d}", "correct": i not in (3, 9)} for i in range(1, 21)]
    picked = choose(results)
    assert [p["id"] for p in picked if p["role"] == "hard"][:2] == ["q03", "q09"]
    assert len([p for p in picked if p["role"] == "hard"]) == 3
    assert len([p for p in picked if p["role"] == "typical"]) == 1
    assert len({p["id"] for p in picked}) == 4


def test_report_applies_the_bar():
    ok = [Row("q", "explain", "r", [("k", True)], True) for _ in range(16)]
    assert report(ok)[1] is True
    assert report(ok[:15] + [Row("q", "x", "r", [("no URL", False)], True)])[1] is False
    assert report([Row("q", "x", "r", [], False) for _ in range(2)] + ok[:14])[1] is False


def test_the_bank_has_69_scorable_questions():
    assert len(scorable_questions()) == 69


def test_markup_matches_the_app_helper():
    # Same cases as app/src/lib/agent-markup.test.ts.
    assert with_markup("sem destaque", []) == "sem destaque"
    marks = [
        {"start": 3, "end": 8, "kind": "underline"},
        {"start": 11, "end": 16, "kind": "italic"},
    ]
    assert with_markup("um termo e outro", marks) == "um __termo__ e *outro*"
    unordered = [
        {"start": 2, "end": 3, "kind": "italic"},
        {"start": 0, "end": 1, "kind": "underline"},
    ]
    assert with_markup("abc", unordered) == "__a__b*c*"


def test_underlined_options_reach_the_tutor():
    q12 = next(q for q in scorable_questions() if q.id.endswith("q12"))
    assert "__" in q12.stem and all("__" in text for text in q12.options.values())
