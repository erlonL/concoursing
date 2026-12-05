import Link from "next/link";
import { notFound } from "next/navigation";
import { StudyError, resultView, displayLetter } from "@/lib/db/study-repository";
import { categoryLabel, getQuestion } from "@/lib/exam";
import { formatDuration } from "@/lib/timer";
import { ResultsReview } from "@/components/results-review";
import { PracticeLauncher } from "@/components/practice-launcher";

export const dynamic = "force-dynamic";
export default async function ResultsPage({ params }: { params: Promise<{ sessionId: string }> }) {
  const { sessionId } = await params;
  let data: ReturnType<typeof resultView>;
  try { data = resultView(sessionId); }
  catch (error) { if (error instanceof StudyError && error.status === 404) notFound(); throw error; }
  const { session, totals, responses, timing } = data;
  const byId = new Map(responses.map((r) => [r.questionId, r]));
  return <div className="narrow-page results-page"><span className="eyebrow">SESSÃO CONCLUÍDA</span><h1>Seu resultado</h1><p>{categoryLabel(session.category)} · {session.mode === "review" ? "Revisão" : "Cronometrado"} · revisão {session.revision}</p>
    <div className="result-grid results-metrics"><div className="metric"><strong>{totals.accuracy === null ? "—" : `${Math.round(totals.accuracy * 100)}%`}</strong><span>Precisão</span><p>{totals.correct} corretas / {totals.answeredScorable} pontuáveis respondidas</p></div><div className="metric"><strong>{totals.unansweredScorable}</strong><span>Sem resposta</span><p>Questões pontuáveis não respondidas</p></div><div className="metric"><strong>{formatDuration(timing.complete || timing.recordedTimeMs > 0 ? timing.recordedTimeMs : null)}</strong><span>{timing.complete ? "Tempo nas questões" : "Tempo registrado"}</span><p>Até responder ou encerrar cada questão</p></div><div className="metric"><strong>{formatDuration(timing.durationMs)}</strong><span>Duração da sessão</span><p>Do início ao encerramento, incluindo pausas</p></div></div>
    <p className="muted">Esta sessão teve {totals.visible} questões. Questões sem resposta não entram na precisão.</p>
    {!timing.complete && <p className="muted">Esta sessão começou antes do registro de tempos por questão. Os tempos antigos não registrados aparecem como “Não registrado”.</p>}
    <h2>Revisar questões</h2><ResultsReview sessionId={session.id} rows={session.order.map((id, index) => {
      const question = getQuestion(id)!;
      const response = byId.get(id);
      return { id, label: `Questão ${index + 1}`, outcome: response?.result === "correct" ? "Correta" : response?.result === "incorrect" ? "Incorreta" : "Sem resposta", choice: response?.choice ? `Sua escolha: ${displayLetter(session, id, response.choice)}` : "Sem escolha", answer: displayLetter(session, id, question.key) ?? "—", time: formatDuration(response?.elapsedMs ?? null) };
    })} /><div className="actions"><PracticeLauncher label="Nova sessão" className="button primary" /><Link className="button secondary" href="/history">Ver histórico</Link></div>
  </div>;
}
