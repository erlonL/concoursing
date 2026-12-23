"use client";

import { flushSync } from "react-dom";
import { useId, useRef, useState } from "react";
import { studyFetch } from "@/lib/study-api";
import { reviewUrl } from "@/lib/paths";
import Link from "next/link";
import { AgentChat } from "./agent-chat";
import { QuestionCard } from "./question-card";
import type { reviewQuestion } from "@/lib/study-repository";

export type ReviewRow = { id: string; label: string; outcome: string; choice: string; answer: string; time: string; hasNote: boolean };
type Review = ReturnType<typeof reviewQuestion>;

function AnswerVisibility({ visible, label, what, small = false, onToggle }: { visible: boolean; label: string; what: string; small?: boolean; onToggle: () => void }) {
  const action = `${visible ? "Ocultar" : "Mostrar"} ${what} de ${label}`;
  return <button type="button" className={`answer-toggle${small ? " small" : ""}`} aria-pressed={visible} aria-label={action} title={action} onClick={onToggle}>
    <svg width={small ? 15 : 20} height={small ? 15 : 20} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" /><circle cx="12" cy="12" r="3" />
      {!visible && <path d="m3 3 18 18" />}
    </svg>
  </button>;
}

function NoteIndicator({ has }: { has: boolean }) {
  if (!has) return <span aria-hidden="true" />;
  return <span className="result-note" role="img" aria-label="Tem anotação" title="Tem anotação">
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 12a8 8 0 0 1-11.6 7.1L3 20.5l1.5-4.9A8 8 0 1 1 21 12Z" /><path d="M8.5 12h.01M12 12h.01M15.5 12h.01" />
    </svg>
  </span>;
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
  const [visibleChoices, setVisibleChoices] = useState<Record<string, boolean>>({});
  function toggleAnswer(id: string) { setVisibleAnswers((previous) => ({ ...previous, [id]: !previous[id] })); }
  function toggleChoice(id: string) { setVisibleChoices((previous) => ({ ...previous, [id]: !previous[id] })); }
  const shown = Boolean(current && visibleAnswers[current.id]);
  const choiceShown = shown || Boolean(current && visibleChoices[current.id]);
  const [error, setError] = useState("");

  async function open(row: ReviewRow) {
    pending.current?.abort();
    const controller = new AbortController();
    pending.current = controller;
    setCurrent(row); setReview(null); setError("");
    const reveal = () => { if (!controller.signal.aborted && !dialog.current?.open) dialog.current?.showModal(); };
    try {
      const response = await studyFetch(`/api/study/sessions/${sessionId}/review/${row.id}`, { signal: controller.signal });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Não foi possível carregar a revisão.");
      if (!controller.signal.aborted) { flushSync(() => setReview(data)); reveal(); }
    } catch (cause) {
      if (!controller.signal.aborted) { flushSync(() => setError((cause as Error).message)); reveal(); }
    }
  }
  function close() { dialog.current?.close(); }

  return <>
    <div className="result-list">{rows.map((row) => <div key={row.id} className="result-row">
      <Link href={reviewUrl(sessionId, row.id)} className="result-question-link" aria-haspopup="dialog" onClick={(event) => {
        if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault(); void open(row);
      }}><span className="result-label">{row.label}</span><span className="result-time">Tempo: {row.time}</span></Link>
      <NoteIndicator has={row.hasNote} />
      <OutcomeIcon outcome={row.outcome} />
    </div>)}</div>
    <dialog ref={dialog} className="setup-dialog review-dialog" aria-labelledby={titleId} onClose={() => { pending.current?.abort(); setCurrent(null); setReview(null); }} onClick={(event) => { if (event.target === dialog.current) close(); }}>
      <div className="review-dialog-heading"><div className="review-title"><h2 id={titleId}>{current?.label ?? "Revisar questão"}</h2>{current && <span className="eye-group"><AnswerVisibility visible={shown} label={current.label} what="resposta correta e sua resposta" onToggle={() => toggleAnswer(current.id)} /><AnswerVisibility small visible={choiceShown} label={current.label} what="sua resposta e anotações" onToggle={() => shown ? toggleAnswer(current.id) : toggleChoice(current.id)} /></span>}</div><button type="button" className="dialog-close" aria-label="Fechar revisão" onClick={close}>×</button></div>
      <div className="review-dialog-body">
        {error ? <div role="alert"><p>{error}</p><button className="button secondary" onClick={() => { if (current) void open(current); }}>Tentar novamente</button></div> : review ? <>
          <QuestionCard question={review.question} selected={choiceShown ? review.choice : null} eliminated={choiceShown ? review.eliminated : []} showKey={shown} />
          <AgentChat key={review.question.id} question={review.question} keyContext={{
            key_status: review.question.keyStatus === "annulled" ? "annulled" : shown && review.question.key ? "revealed" : "hidden",
            official_key: shown && review.question.key ? review.question.key : null,
            learner_answer: choiceShown ? review.choice : null,
          }} />
          {review.note && <section className="review-note"><h3>Anotação desta sessão</h3>{choiceShown ? <p className="note-body note-revealed">{review.note}</p> : <div className="note-redacted" title="Mostre sua resposta para ver a anotação"><span className="sr-only">Anotação oculta</span><span className="note-bar" aria-hidden="true" /><span className="note-bar" aria-hidden="true" /><span className="note-bar" aria-hidden="true" /></div>}</section>}
        </> : <p role="status">Carregando questão…</p>}
        {current && <div className="actions"><Link className="text-link" href={reviewUrl(sessionId, current.id)}>Revisar →</Link></div>}
      </div>
    </dialog>
  </>;
}
