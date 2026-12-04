import Link from "next/link";
import { notFound } from "next/navigation";
import { StudyError, resultView } from "@/lib/db/study-repository";
import { categoryLabel, getQuestion } from "@/lib/exam";
import { PracticeLauncher } from "@/components/practice-launcher";

export const dynamic = "force-dynamic";
export default async function ResultsPage({ params }: { params: Promise<{ sessionId: string }> }) {
  const { sessionId } = await params;
  let data: ReturnType<typeof resultView>;
  try { data = resultView(sessionId); }
  catch (error) { if (error instanceof StudyError && error.status === 404) notFound(); throw error; }
  const { session, totals, responses } = data;
  const byId = new Map(responses.map((r) => [r.questionId, r]));
  return <div className="narrow-page results-page"><span className="eyebrow">SESSÃO CONCLUÍDA</span><h1>Seu resultado</h1><p>{categoryLabel(session.category)} · {session.mode === "review" ? "Revisão" : "Cronometrado"} · revisão {session.revision}</p>
    <div className="result-grid"><div className="metric"><strong>{totals.accuracy === null ? "—" : `${Math.round(totals.accuracy * 100)}%`}</strong><span>Precisão</span><p>{totals.correct} corretas / {totals.answeredScorable} pontuáveis respondidas</p></div><div className="metric"><strong>{totals.unansweredScorable}</strong><span>Sem resposta</span><p>Questões pontuáveis não respondidas</p></div><div className="metric"><strong>{totals.annulledAnswered}</strong><span>Anuladas respondidas</span><p>Fora de acertos e erros</p></div></div>
    <p className="muted">Esta sessão teve {totals.visible} questões visíveis e {totals.scorable} pontuáveis. Questões sem resposta não entram na precisão.</p>
    <h2>Revisar questões</h2><div className="result-list">{session.order.map((id) => {
      const question = getQuestion(id)!;
      const response = byId.get(id);
      return <Link href={`/questions/${session.revision}/${id}`} key={id} className="result-row"><span>Questão {question.number}</span><span>{question.keyStatus === "annulled" ? "Anulada" : response?.result === "correct" ? "Correta" : response?.result === "incorrect" ? "Incorreta" : "Sem resposta"}</span><span>{response?.choice ? `Sua escolha: ${response.choice}` : "—"} · Gabarito: {question.key ?? "—"}</span></Link>;
    })}</div><div className="actions"><PracticeLauncher label="Nova sessão" className="button primary" /><Link className="button secondary" href="/history">Ver histórico</Link></div>
  </div>;
}
