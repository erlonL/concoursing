"use client";

import { useId, useRef, useState } from "react";
import { formatDuration } from "@/lib/timer";
import { QuestionCard } from "./question-card";
import type { reviewQuestion } from "@/lib/db/study-repository";

export type ReviewRow = { id: string; label: string; outcome: string; choice: string; answer: string; time: string };
type Review = ReturnType<typeof reviewQuestion>;

function AnswerVisibility({ visible, label, onToggle }: { visible: boolean; label: string; onToggle: () => void }) {
  const action = `${visible ? "Ocultar" : "Mostrar"} resposta de ${label}`;
  return <button type="button" className="answer-visibility" aria-label={action} title={action} aria-pressed={visible} onClick={onToggle}>
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" /><circle cx="12" cy="12" r="3" />
      {!visible && <path d="m3 3 18 18" />}
    </svg>
  </button>;
}

function OutcomeIcon({ outcome }: { outcome: string }) {
  return <span className={`result-outcome ${outcome === "Correta" ? "correct" : outcome === "Incorreta" ? "incorrect" : "unanswered"}`} role="img" aria-label={outcome} title={outcome}>
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {outcome === "Correta" ? <path d="m5 12 4 4L19 6" /> : outcome === "Incorreta" ? <path d="m6 6 12 12M18 6 6 18" /> : <path d="M6 12h12" />}
    </svg>
  </span>;
}

export function ResultsReview({ sessionId, rows }: { sessionId: string; rows: ReviewRow[] }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const pending = useRef<AbortController | null>(null);
  const titleId = useId();
  const [current, setCurrent] = useState<ReviewRow | null>(null);
  const [review, setReview] = useState<Review | null>(null);
  const [visibleAnswers, setVisibleAnswers] = useState<Record<string, boolean>>({});
  function toggleAnswer(id: string) { setVisibleAnswers((previous) => ({ ...previous, [id]: !previous[id] })); }
  const [error, setError] = useState("");

  async function open(row: ReviewRow) {
    pending.current?.abort();
    const controller = new AbortController();
    pending.current = controller;
    setCurrent(row); setReview(null); setError("");
    if (!dialog.current?.open) dialog.current?.showModal();
    try {
      const response = await fetch(`/api/study/sessions/${sessionId}/review/${row.id}`, { signal: controller.signal });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Não foi possível carregar a revisão.");
      if (!controller.signal.aborted) setReview(data);
    } catch (cause) {
      if (!controller.signal.aborted) setError((cause as Error).message);
    }
  }
  function close() { dialog.current?.close(); }

  return <>
    <div className="result-list">{rows.map((row) => <div key={row.id} className="result-row">
      <a href={`/review/${sessionId}/${row.id}`} className="result-question-link" aria-haspopup="dialog" onClick={(event) => {
        if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault(); void open(row);
      }}><span className="result-label">{row.label}</span><span className="result-answer">{visibleAnswers[row.id] ? `Resposta correta: ${row.answer}` : ""}</span><span className="result-time">Tempo: {row.time}</span></a>
      <AnswerVisibility visible={Boolean(visibleAnswers[row.id])} label={row.label} onToggle={() => toggleAnswer(row.id)} />
      <OutcomeIcon outcome={row.outcome} />
    </div>)}</div>
    <dialog ref={dialog} className="setup-dialog review-dialog" aria-labelledby={titleId} onClose={() => { pending.current?.abort(); setCurrent(null); setReview(null); }} onClick={(event) => { if (event.target === dialog.current) close(); }}>
      <div className="review-dialog-heading"><div><span className="eyebrow">Revisão da sessão</span><h2 id={titleId}>{current?.label ?? "Revisar questão"}</h2></div><button type="button" className="dialog-close" aria-label="Fechar revisão" onClick={close}>×</button></div>
      <div className="review-dialog-body">
        {error ? <div role="alert"><p>{error}</p><button className="button secondary" onClick={() => { if (current) void open(current); }}>Tentar novamente</button></div> : review ? <>
          <div className="review-toolbar"><p className="review-outcome">{current?.choice} · Tempo na questão: {formatDuration(review.elapsedMs)}</p>
            {current && <><AnswerVisibility visible={Boolean(visibleAnswers[current.id])} label={current.label} onToggle={() => toggleAnswer(current.id)} /><OutcomeIcon outcome={current.outcome} /></>}
          </div>
          <QuestionCard question={review.question} selected={review.choice} showKey={Boolean(current && visibleAnswers[current.id])} />
          {review.note && <section className="review-note"><h3>Anotação desta sessão</h3><p className="note-body">{review.note}</p></section>}
        </> : <p role="status">Carregando questão…</p>}
        {current && <div className="actions"><a className="text-link" href={`/review/${sessionId}/${current.id}`}>Abrir página de revisão</a></div>}
      </div>
    </dialog>
  </>;
}
