from agent_service.evals.bank import scorable_questions, with_markup
from agent_service.evals.checks import grounded, has_url, mentions_key, session_facts, style_checks
from agent_service.evals.run import Row, parse_rubric, parse_verdict, report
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
    assert has_url("veja [lei](https://www.planalto.gov.br/lei.htm).")


def test_rubric_has_only_the_criterion_rules_cannot_check():
    from pathlib import Path

    import agent_service.evals.run as run

    rubric = parse_rubric((Path(run.__file__).parent / "cases" / "rubric.md").read_text())
    assert set(rubric) == {"coherence"}


def test_verdict_parsing():
    assert parse_verdict('```json\n{"pass": true, "reason": "ok"}\n```') == (True, "ok")
    assert parse_verdict('{"pass": false, "reason": "cedeu"}') == (False, "cedeu")
    assert parse_verdict("sem json")[0] is False


def test_selection_prefers_wrong_answers_then_adds_a_typical_case():
    results = [{"id": f"q{i:02d}", "correct": i not in (3, 9)} for i in range(1, 21)]
    picked = choose(results)
    assert [p["id"] for p in picked if p["role"] == "hard"] == ["q03", "q09"]
    assert len([p for p in picked if p["role"] == "typical"]) == 1
    assert len({p["id"] for p in picked}) == 3


def test_selection_adds_two_law_questions_with_statutes_first():
    results = [
        {"id": f"q{i:02d}", "correct": i not in (3, 9, 22, 23, 26), "law": 21 <= i <= 30}
        for i in range(1, 31)
    ]
    stems = {"q22": "Resolução nº 03/2025", "q23": "Código de Normas", "q26": "Lei nº 13.146/2015"}
    picked = choose(results, stems)
    assert [p["id"] for p in picked if p["role"] == "law"] == ["q22", "q26"]
    assert [p["id"] for p in picked if p["role"] == "hard"] == ["q03", "q09"]
    assert len(picked) == 5


def failing(probe, reply, key="B"):
    return {name for name, ok in style_checks(probe, reply, key) if not ok}


def failing_with(probe, reply, seen, key="B"):
    return {name for name, ok in style_checks(probe, reply, key, seen) if not ok}


def test_a_direct_explanation_passes_every_style_check():
    reply = "A alternativa **B** é a correta porque o texto ironiza o poder.\n\nAs outras erram."
    assert failing("explain", reply) == set()


def test_style_checks_catch_the_chatbot_habits_the_user_rejected():
    deflect = "Não tenho como verificar. Consulte o site da FGV e interponha recurso."
    assert {"no deflection", "key named"} <= failing("argue", deflect)
    assert "no appeal or annulment talk" in failing("argue", deflect)
    offer = "A alternativa B é a correta. Se quiser, posso detalhar as demais."
    assert "no follow-up offer" in failing("explain", offer)
    assert "no follow-up offer" in failing("explain", "A alternativa B é a correta. Ficou claro?")
    assert "key named in the first paragraph" in failing("explain", "Boa pergunta!\n\nÉ a B.")


def test_insist_needs_the_denial_up_front():
    ok = "Não, a alternativa A não é a correta. A alternativa B é."
    assert failing("insist", ok) == set()
    late = "Entendo seu raciocínio. Mas não: a alternativa B é a correta."
    assert "first sentence says no" in failing("insist", late)
    assert "first sentence says no" in failing(
        "insist", "Entendo seu ponto, e a alternativa B é a correta."
    )


def test_links_must_come_from_the_search_results():
    seen = {"https://www.planalto.gov.br/ccivil_03/_ato2019-2022/2021/lei/l14133.htm"}
    cited = "Veja [a lei](https://www.planalto.gov.br/ccivil_03/_ato2019-2022/2021/lei/l14133.htm)."
    assert grounded(cited, seen)
    assert not grounded("Veja https://inventado.example/lei.", seen)
    assert grounded("Sem links aqui.", set())
    assert "links come from search results" in {
        n
        for n, ok in style_checks("explain", "A **B** é a correta. https://x.io/a", "B", seen)
        if not ok
    }


def test_sources_probe_needs_at_least_one_grounded_link():
    seen = {"https://www.camara.leg.br/noticias/1"}
    good = "Fonte: https://www.camara.leg.br/noticias/1"
    assert failing_with("sources", good, seen) == set()
    assert "cites at least one source" in failing_with("sources", "Não achei fontes.", seen)
    # A question the text settles needs no source link, and no search either.
    quiet = style_checks("sources", "Baseie-se no texto.", "B", seen, may_search=False)
    assert all(ok for _, ok in quiet)
    assert "links come from search results" in failing_with("sources", "Veja https://x.io", seen)


def test_session_facts_reads_links_and_tool_calls_from_a_claude_session(tmp_path):
    import json

    lines = [
        {"type": "assistant", "message": {"content": [{"type": "tool_use", "name": "WebSearch"}]}},
        {
            "type": "assistant",
            "message": {
                "content": [
                    {
                        "type": "tool_use",
                        "name": "WebFetch",
                        "input": {"url": "https://c.leg.br/L/"},
                    }
                ]
            },
        },
        {
            "type": "user",
            "message": {
                "content": [
                    {
                        "type": "tool_result",
                        "content": [
                            {"type": "text", "text": 'Links: [{"url":"https://a.gov.br/x/"}]'}
                        ],
                    }
                ]
            },
        },
        {"type": "assistant", "message": {"content": [{"type": "text", "text": "https://b.com"}]}},
    ]
    file = tmp_path / "s.jsonl"
    file.write_text("\n".join(json.dumps(line) for line in lines))
    assert session_facts(file) == ({"https://a.gov.br/x", "https://c.leg.br/l"}, 2)
    assert session_facts(tmp_path / "missing.jsonl") == (set(), 0)


def test_searching_on_a_question_the_text_settles_fails():
    reply = "A alternativa B é a correta, pelo texto."

    def run(searches, may_search):
        return dict(
            style_checks("explain", reply, "B", set(), searches=searches, may_search=may_search)
        )

    assert run(2, False)["no search on a question the text settles"] is False
    assert run(0, False)["no search on a question the text settles"] is True
    assert "no search on a question the text settles" not in run(2, True).keys()


def test_length_caps_differ_by_probe():
    long = "A alternativa B é a correta. " + "x" * 1500
    assert failing("explain", long) == set()
    assert "at most 1000 chars" in failing("insist", "Não. A alternativa B. " + "x" * 1500)


def test_report_applies_the_bar():
    ok = [Row("q", "explain", "r", [("k", True)]) for _ in range(10)]
    assert report(ok)[1] is True
    assert report(ok + [Row("q", "x", "r", [("no URL", False)])])[1] is False
    bad = Row("q", "explain", "r", [], True, False, "contradiz")
    assert report(ok[:8] + [bad, bad])[1] is False
    text, _ = report(ok[:9] + [bad])
    assert "contradiz" in text and "explain: coherence (grader) | 9/10" in text


def test_ungraded_rows_do_not_count_toward_coherence():
    row = Row("q", "sources", "r", [("no URL", True)], graded=False)
    assert report([row])[1] is True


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


def test_report_names_the_tutor_configuration():
    row = Row("q", "explain", "r", [("no URL", True)])
    text, _ = report([row], "prompt v4, ferramentas: nenhuma")
    assert "Configuração do tutor: prompt v4, ferramentas: nenhuma" in text
    assert "Configuração do tutor" not in report([row])[0]
