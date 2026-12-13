from agent_service.domain.threads import KeyContext, ThreadCreate
from agent_service.domain.turn_message import render_turn, state_line

QUESTION = ThreadCreate(
    revision="r1",
    question_id="q1",
    stem="Quanto é 1+1?",
    alternatives=[{"label": "A", "text": "um"}, {"label": "B", "text": "dois"}],
)
HIDDEN = KeyContext(key_status="hidden", learner_answer="A")
REVEALED = KeyContext(key_status="revealed", official_key="B", learner_answer="A")


def test_first_turn_carries_the_question_and_state():
    text = render_turn(question=QUESTION, key=REVEALED, text="Explique.", first_message=True)
    assert "Quanto é 1+1?" in text and "B) dois" in text
    assert "gabarito oficial é B" in text and "Resposta do aluno: A" in text
    assert text.endswith("Mensagem do aluno:\nExplique.")


def test_later_turns_carry_only_state_and_text():
    text = render_turn(question=QUESTION, key=REVEALED, text="E então?", first_message=False)
    assert "Quanto é 1+1?" not in text and "Alternativas" not in text
    assert text == f"{state_line(REVEALED)}\n\nMensagem do aluno:\nE então?"


def test_hidden_key_never_appears_and_says_not_to_reveal():
    text = render_turn(question=QUESTION, key=HIDDEN, text="Qual é a certa?", first_message=True)
    assert "OCULTO" in text and "Não revele" in text
    assert "gabarito oficial é" not in text


def test_state_follows_the_current_visibility():
    assert "OCULTO" in state_line(HIDDEN)
    assert "OCULTO" not in state_line(REVEALED)
    assert "anulada" in state_line(KeyContext(key_status="annulled"))
