"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { PracticeLauncher } from "./practice-launcher";
import { categoryLabel } from "@/lib/exam-public";
import type { CategoryFilter } from "@/lib/exam-public";
import styles from "@/app/results/[sessionId]/page.module.css";

export type HistoryEntry = { id: string; title: string; categoryName: string; modeLabel: string; dateLabel: string; active: boolean; mode: string; category: CategoryFilter; createdAt: string; questionCount: number; score: { correct: number; total: number } | null };
type Sort = "date-desc" | "date-asc" | "questions-desc" | "questions-asc" | "correct-desc" | "correct-asc";
export function HistoryList({ entries }: { entries: HistoryEntry[] }) {
  const [items, setItems] = useState(entries);
  const [action, setAction] = useState<{ item: HistoryEntry; kind: "finish" | "delete" } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const router = useRouter();
  const [mode, setMode] = useState("all");
  const [category, setCategory] = useState("all");
  const [sort, setSort] = useState<Sort>("date-desc");
  const visible = useMemo(() => items
    .filter((item) => (mode === "all" || item.mode === mode) && (category === "all" || item.category === category))
    .sort((a, b) => {
      if (sort.startsWith("date")) return (Date.parse(a.createdAt) - Date.parse(b.createdAt)) * (sort === "date-asc" ? 1 : -1);
      if (sort.startsWith("correct")) {
        // Sessions without a score (still active) always go last.
        if (!a.score || !b.score) return a.score ? -1 : b.score ? 1 : 0;
        return (a.score.correct - b.score.correct) * (sort === "correct-asc" ? 1 : -1);
      }
      return (a.questionCount - b.questionCount) * (sort === "questions-asc" ? 1 : -1);
    }), [items, mode, category, sort]);
  useEffect(() => setItems(entries), [entries]);
  function choose(item: HistoryEntry, kind: "finish" | "delete") {
    setAction({ item, kind }); setError(""); dialog.current?.showModal();
  }
  async function confirm() {
    if (!action || busy) return;
    setBusy(true); setError("");
    try {
      const response = await fetch(`/api/study/sessions/${action.item.id}${action.kind === "finish" ? "/finish" : ""}`, { method: action.kind === "finish" ? "POST" : "DELETE", headers: { "Content-Type": "application/json" }, body: action.kind === "finish" ? "{}" : undefined });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Não foi possível atualizar a sessão.");
      setItems((prior) => action.kind === "delete" ? prior.filter((item) => item.id !== action.item.id) : prior.map((item) => item.id === action.item.id ? { ...item, active: false } : item));
      dialog.current?.close(); router.refresh();
    } catch (cause) { setError((cause as Error).message); }
    finally { setBusy(false); }
  }
  return <>
    {items.length === 0 ? <div className="empty">Você ainda não tem sessões no histórico. <PracticeLauncher label="Começar agora" className="text-link text-button" /></div> : <>
      <div className="history-filters">
        <label>Tipo<select value={mode} onChange={(e) => setMode(e.target.value)}><option value="all">Todos</option><option value="review">Revisão</option><option value="timed">Cronometrado</option></select></label>
        <label>Categoria<select value={category} onChange={(e) => setCategory(e.target.value)}><option value="all">Todas</option>{(["portugues", "legislacao-etica", "especificos"] as const).map((c) => <option key={c} value={c}>{categoryLabel(c)}</option>)}</select></label>
        <label>Ordenar por<select value={sort} onChange={(e) => setSort(e.target.value as Sort)}><option value="date-desc">Data (mais recente)</option><option value="date-asc">Data (mais antiga)</option><option value="questions-desc">Questões (mais)</option><option value="questions-asc">Questões (menos)</option><option value="correct-desc">Acertos (mais)</option><option value="correct-asc">Acertos (menos)</option></select></label>
      </div>
      {visible.length === 0 ? <div className="empty">Nenhuma sessão corresponde aos filtros.</div> : <div className="history-list">{visible.map((item) => <article key={item.id} className="history-row history-entry">
      <Link className="history-session-link" href={item.active ? `/practice/${item.id}` : `/results/${item.id}`}><div><div className="history-heading"><strong>{item.title}</strong><small className="history-meta">
        <span className="history-date" title="Data"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>{item.dateLabel}</span>
        <span className="history-icon" title={item.modeLabel} aria-label={item.modeLabel} role="img">{item.mode === "review" ? <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg> : <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M9 2h6"/></svg>}</span>
        <span className="history-count" title={`${item.questionCount} questões`} aria-label={`${item.questionCount} questões`} role="img">{item.questionCount}</span>
      {item.score && <span className="history-score" title="Acertos" aria-label={`${item.score.correct} de ${item.score.total} corretas`}><span className={`${styles.scoreCorrect} ${item.score.correct === 0 ? styles.tierZero : item.score.correct === item.score.total ? styles.tierPerfect : item.score.correct * 2 <= item.score.total ? styles.tierLow : ""}`}>{item.score.correct}</span><span className="history-score-total">/{item.score.total}</span></span>}
      </small></div><small className="history-category">{item.categoryName}</small></div><span>{item.active ? "Retomar →" : "Resultado →"}</span></Link>
      <div className="history-actions">{item.active && <button className="text-button" onClick={() => choose(item, "finish")}>Encerrar sessão</button>}</div>
    </article>)}</div>}</>}
    <dialog ref={dialog} className="setup-dialog" aria-labelledby={titleId} onClose={() => { setAction(null); setError(""); }} onCancel={(event) => { if (busy) event.preventDefault(); }} onClick={(event) => { if (!busy && event.target === dialog.current) dialog.current.close(); }}>
      <div className="setup-dialog-inner"><h2 id={titleId}>{action?.kind === "delete" ? "Excluir sessão?" : "Encerrar sessão?"}</h2><p>{action?.item.title} · {action?.item.categoryName}</p><p>{action?.kind === "delete" ? "A sessão, suas respostas e anotações serão excluídas. As questões salvas permanecem." : "As questões que você não respondeu ficarão sem resposta. A sessão continuará no histórico para consultar o resultado."}</p>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="actions"><button className="button secondary" disabled={busy} onClick={() => dialog.current?.close()}>Cancelar</button><button className="button primary" disabled={busy} onClick={() => void confirm()}>{busy ? "Salvando…" : action?.kind === "delete" ? "Excluir sessão" : "Encerrar sessão"}</button></div>
      </div>
    </dialog>
  </>;
}
