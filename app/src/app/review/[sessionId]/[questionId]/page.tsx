import Link from "next/link";
import { formatDuration } from "@/lib/timer";
import { notFound } from "next/navigation";
import { QuestionCard } from "@/components/question-card";
import { resultView, questionForSession, displayLetter, getNote, StudyError } from "@/lib/db/study-repository";

export const dynamic = "force-dynamic";
export default async function SessionQuestionPage({ params }: { params: Promise<{ sessionId: string; questionId: string }> }) {
  const { sessionId, questionId } = await params;
  try {
    const { session, responses } = resultView(sessionId);
    const question = questionForSession(session, questionId);
    const note = getNote(sessionId, questionId);
    const response = responses.find((item) => item.questionId === questionId);
    return <div className="narrow-page"><span className="eyebrow">REVISÃO DA SESSÃO</span><h1>Questão {session.order.indexOf(questionId) + 1} de {session.order.length}</h1><p className="muted">Tempo na questão: {formatDuration(response?.elapsedMs ?? null)}</p><QuestionCard question={question} selected={displayLetter(session, questionId, response?.choice ?? null)} showKey />{note && <section className="surface-card review-note"><h2>Anotação desta sessão</h2><p className="note-body">{note}</p></section>}<div className="actions"><Link href={`/results/${sessionId}`} className="text-link">Voltar ao resultado</Link></div></div>;
  } catch (error) { if (error instanceof StudyError && [404, 409].includes(error.status)) notFound(); throw error; }
}
