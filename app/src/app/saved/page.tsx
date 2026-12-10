"use client";

import Link from "next/link";
import { savedIds } from "@/lib/study-repository";
import { categoryLabel, getQuestion, revision } from "@/lib/exam";
import { PracticeLauncher } from "@/components/practice-launcher";
import { useClientValue } from "@/lib/use-client-value";

export default function SavedPage() {
  const items = useClientValue(() => savedIds().map((id) => getQuestion(id)!).filter(Boolean));
  return <div className="narrow-page"><span className="eyebrow">SEU CADERNO</span><h1>Questões salvas</h1>{!items ? <p className="muted" role="status">Carregando…</p> : items.length === 0 ? <div className="empty">Nenhuma questão salva ainda. <PracticeLauncher label="Começar a praticar" className="text-link text-button" /></div> : <div className="history-list">{items.map((question) => <Link key={question.id} href={`/questions/${revision}/${question.id}`} className="history-row"><div><strong>{question.stem.slice(0, 110)}{question.stem.length > 110 ? "…" : ""}</strong><small>{categoryLabel(question.category)}</small></div><span>Revisar →</span></Link>)}</div>}</div>;
}
