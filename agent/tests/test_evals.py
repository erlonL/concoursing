from agent_service.evals.bank import scorable_questions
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
