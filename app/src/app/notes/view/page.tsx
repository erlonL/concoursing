"use client";

import Link from "next/link";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { getNote } from "@/lib/study-repository";
import { categoryLabel, getQuestion } from "@/lib/exam";
import { useClientValue } from "@/lib/use-client-value";
import { layoutStem } from "@/lib/stem-layout";

function ArchivedNote() {
  const params = useSearchParams();
  const sessionId = params.get("id") ?? "";
  const questionId = params.get("q") ?? "";
  const body = useClientValue(() => { try { return getNote(sessionId, questionId); } catch { return null; } }, [sessionId, questionId]);
  const question = getQuestion(questionId);
  if (body === undefined) return <p className="muted" role="status">Carregando…</p>;
  if (!question || !body?.trim()) return <div className="narrow-page"><h1>Anotação não encontrada</h1><div className="actions"><Link href="/notes" className="text-link">Voltar ao arquivo</Link></div></div>;
  return <div className="narrow-page"><span className="eyebrow">CONSULTA AO ARQUIVO</span><h1>Anotação anterior</h1><p className="intro">{categoryLabel(question.category)} · Anotação de uma sessão específica</p><div className="surface-card"><p className="note-body">{layoutStem(question.id, question.stem)}</p><h2>Sua anotação</h2><p className="note-body">{body}</p></div><div className="actions"><Link href="/notes" className="text-link">Voltar ao arquivo</Link></div></div>;
}
export default function ArchivedNotePage() { return <Suspense fallback={null}><ArchivedNote /></Suspense>; }
