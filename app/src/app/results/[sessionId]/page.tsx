import styles from './page.module.css';
import Link from "next/link";
import { notFound } from "next/navigation";
import { StudyError, history, resultView, displayLetter, getNote } from "@/lib/db/study-repository";
import { categoryLabel, examLabel, getQuestion } from "@/lib/exam";
import { formatDuration } from "@/lib/timer";
import { ResultsReview } from "@/components/results-review";
import { ResizableMetrics } from "@/components/resizable-metrics";
import { TimeChart } from "@/components/time-chart";
import { HistoryBreadcrumb } from "@/components/historyBreadcrumb";
import { PracticeLauncher } from "@/components/practice-launcher";

export const dynamic = "force-dynamic";
export default async function ResultsPage({ params }: { params: Promise<{ sessionId: string }> }) {
  const { sessionId } = await params;
  let data: ReturnType<typeof resultView>;
  try { data = resultView(sessionId); }
  catch (error) { if (error instanceof StudyError && error.status === 404) notFound(); throw error; }
  const { session, totals, responses, timing } = data;
  const scoreTier = totals.correct === 0 ? styles.tierZero
    : totals.correct === totals.answeredScorable ? styles.tierPerfect
    : totals.correct * 2 <= totals.answeredScorable ? styles.tierLow : "";
  const dayKey = (iso: string) => new Date(iso).toLocaleDateString("pt-BR");
  const sessionDay = dayKey(session.createdAt);
  const sessionNumber = Math.max(1, history().filter((s) => dayKey(s.createdAt) === sessionDay && s.createdAt <= session.createdAt).length);
  const sessionDate = new Date(session.createdAt).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "2-digit" });
  const modeLabel = session.mode === "review" ? "Revisão" : "Cronometrado";
  const byId = new Map(responses.map((r) => [r.questionId, r]));
  return <div className="narrow-page results-page">
    <HistoryBreadcrumb current={`Sessão ${sessionNumber} de ${sessionDate} · ${modeLabel} · ${examLabel} · ${categoryLabel(session.category)}`} />
<h1>Resultados</h1>
    <ResizableMetrics left={<div className="metric"><p className={styles.metricLabel}>Você acertou...</p><strong><span className={`${styles.scoreCorrect} ${scoreTier}`}>{totals.correct}</span><small className={`${styles.metricSub} ${styles.pageSmall2}`}>de</small><span className={styles.scoreTotal}>{totals.answeredScorable}</span><small className={`${styles.metricSub} ${styles.pageSmall}`}>questões</small></strong>{totals.accuracy !== null && <p className={styles.accuracy}>{Math.round(totals.accuracy * 100)}% de precisão</p>}</div>} right={<div className="metric"><p className={styles.metricLabel}>A sessão durou...</p><strong>{formatDuration(timing.durationMs)}</strong>
{timing.complete && <TimeChart points={session.order.map((id, index) => { const r = byId.get(id); return { label: `Questão ${index + 1}`, ms: r?.elapsedMs ?? null, outcome: r?.result === "correct" ? "Correta" : r?.result === "incorrect" ? "Incorreta" : "Sem resposta" }; })} />}
    </div>} />
    {!timing.complete && <p className="muted">Esta sessão começou antes do registro de tempos por questão. Os tempos antigos não registrados aparecem como “Não registrado”.</p>}
    <h2>Revisar questões</h2><ResultsReview sessionId={session.id} rows={session.order.map((id, index) => {
      const question = getQuestion(id)!;
      const response = byId.get(id);
      return { id, label: `Questão ${index + 1}`, outcome: response?.result === "correct" ? "Correta" : response?.result === "incorrect" ? "Incorreta" : "Sem resposta", choice: response?.choice ? `Sua escolha: ${displayLetter(session, id, response.choice)}` : "Sem escolha", answer: displayLetter(session, id, question.key) ?? "—", time: formatDuration(response?.elapsedMs ?? null), hasNote: getNote(session.id, id).trim() !== "" };
    })} /><div className="actions"><PracticeLauncher label="Nova sessão" className="button primary" /><Link className="button secondary" href="/history">Ver histórico</Link></div>
  </div>;
}
