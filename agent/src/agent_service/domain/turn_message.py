"""The text sent to the provider for one turn.

Hard rules:
- Never the chat history: the provider session keeps it. A turn carries the new text plus a
  state line saying what the learner can see now.
- The first turn also carries the question (stem and alternatives).
- With the key hidden, the key never appears in the message.
"""

from .threads import KeyContext, ThreadCreate


def state_line(key: KeyContext) -> str:
    answer = f" Resposta do aluno: {key.learner_answer}." if key.learner_answer else ""
    if key.key_status == "revealed":
        return f"[Estado: o gabarito oficial é {key.official_key}.{answer}]"
    if key.key_status == "annulled":
        return f"[Estado: a questão foi anulada pela banca; não há gabarito oficial.{answer}]"
    return (
        "[Estado: o gabarito oficial está OCULTO para o aluno. "
        f"Não revele nem sugira qual é a alternativa correta.{answer}]"
    )


def question_block(question: ThreadCreate) -> str:
    options = "\n".join(f"{a.label}) {a.text}" for a in question.alternatives)
    return f"Questão:\n{question.stem}\n\nAlternativas:\n{options}"


def render_turn(
    *, question: ThreadCreate, key: KeyContext, text: str, first_message: bool
) -> str:
    parts = [question_block(question)] if first_message else []
    parts += [state_line(key), f"Mensagem do aluno:\n{text}"]
    return "\n\n".join(parts)
