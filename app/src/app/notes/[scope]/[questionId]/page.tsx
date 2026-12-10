import Link from "next/link";
import { notFound } from "next/navigation";
import { getNote, getLegacyNote, StudyError } from "@/lib/db/study-repository";
import { categoryLabel, getQuestion } from "@/lib/exam";

export const dynamic = "force-dynamic";
export default async function ArchivedNotePage({ params }: { params: Promise<{ scope: string; questionId: string }> }) {
  const { scope, questionId } = await params;
  const question = getQuestion(questionId);
  if (!question) notFound();
  let body: string;
  try { body = scope === "legacy" ? getLegacyNote(questionId) : getNote(scope, questionId); }
  catch (error) { if (error instanceof StudyError && error.status === 404) notFound(); throw error; }
  if (!body.trim()) notFound();
  return <div className="narrow-page"><span className="eyebrow">CONSULTA AO ARQUIVO</span><h1>Anotação anterior</h1><p className="intro">{categoryLabel(question.category)} · {scope === "legacy" ? "Anotação preservada do formato anterior" : "Anotação de uma sessão específica"}</p><div className="surface-card"><p>{question.stem}</p><h2>Sua anotação</h2><p className="note-body">{body}</p></div><div className="actions"><Link href="/notes" className="text-link">Voltar ao arquivo</Link></div></div>;
}
