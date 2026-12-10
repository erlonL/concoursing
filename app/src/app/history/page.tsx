"use client";

import { history, sessionScore } from "@/lib/study-repository";
import { categoryLabel } from "@/lib/exam";
import { HistoryList } from "@/components/history-list";
import { useClientValue } from "@/lib/use-client-value";

export default function HistoryPage() {
  const entries = useClientValue(() => {
    const sessions = history();
    const dayOf = (session: { createdAt: string }) => new Date(session.createdAt).toLocaleDateString("pt-BR");
    const dayNumber = new Map<string, number>();
    const counters = new Map<string, number>();
    [...sessions].sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt)).forEach((session) => {
      const next = (counters.get(dayOf(session)) ?? 0) + 1;
      counters.set(dayOf(session), next); dayNumber.set(session.id, next);
    });
    return sessions.map((session) => ({ id: session.id, title: `Sessão ${dayNumber.get(session.id)}`, categoryName: categoryLabel(session.category), mode: session.mode, category: session.category, createdAt: session.createdAt, questionCount: session.order.length, score: sessionScore(session), active: session.state === "active", modeLabel: session.mode === "review" ? "Revisão" : `Cronometrado · ${session.secondsPerQuestion} s/questão`, dateLabel: new Date(session.createdAt).toLocaleDateString("pt-BR") }));
  });
  return <div className="narrow-page"><h1>Histórico</h1>{entries ? <HistoryList entries={entries} /> : <p className="muted" role="status">Carregando…</p>}</div>;
}
