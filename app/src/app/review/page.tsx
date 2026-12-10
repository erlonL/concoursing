"use client";

import Link from "next/link";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { formatDuration } from "@/lib/timer";
import { QuestionCard } from "@/components/question-card";
import { resultView, questionForSession, displayLetter, getNote } from "@/lib/study-repository";
import { resultsUrl } from "@/lib/paths";
import { useClientValue } from "@/lib/use-client-value";

function SessionQuestion() {
  const params = useSearchParams();
  const sessionId = params.get("id") ?? "";
  const questionId = params.get("q") ?? "";
  const data = useClientValue(() => {
    try {
      const { session, responses } = resultView(sessionId);
      return { session, question: questionForSession(session, questionId), note: getNote(sessionId, questionId), response: responses.find((item) => item.questionId === questionId) };
    } catch { return null; }
  }, [sessionId, questionId]);
  if (data === undefined) return <p className="muted" role="status">Carregando…</p>;
  if (data === null) return <div className="narrow-page"><h1>Questão não encontrada</h1><div className="actions"><Link href="/history" className="text-link">Voltar ao histórico</Link></div></div>;
  const { session, question, note, response } = data;
  return <div className="narrow-page"><span className="eyebrow">REVISÃO DA SESSÃO</span><h1>Questão {session.order.indexOf(questionId) + 1} de {session.order.length}</h1><p className="muted">Tempo na questão: {formatDuration(response?.elapsedMs ?? null)}</p><QuestionCard question={question} selected={displayLetter(session, questionId, response?.choice ?? null)} showKey />{note && <section className="surface-card review-note"><h2>Anotação desta sessão</h2><p className="note-body">{note}</p></section>}<div className="actions"><Link href={resultsUrl(sessionId)} className="text-link">Voltar ao resultado</Link></div></div>;
}
export default function SessionQuestionPage() { return <Suspense fallback={null}><SessionQuestion /></Suspense>; }
