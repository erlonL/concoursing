import Link from "next/link";
import { notes } from "@/lib/db/study-repository";
import { getQuestion, revision } from "@/lib/exam";
import { PracticeLauncher } from "@/components/practice-launcher";

export const dynamic = "force-dynamic";
export default function NotesPage() {
  const items = notes();
  return <div className="narrow-page"><span className="eyebrow">SEU CADERNO</span><h1>Notas</h1>{items.length === 0 ? <div className="empty">Você ainda não escreveu notas. <PracticeLauncher label="Abrir uma sessão" className="text-link text-button" /></div> : <div className="history-list">{items.map((item) => <Link href={`/questions/${revision}/${item.questionId}`} key={item.questionId} className="history-row"><div><strong>Questão {getQuestion(item.questionId)?.number}</strong><small>{item.body.slice(0, 120)}</small></div><span>Abrir →</span></Link>)}</div>}</div>;
}
