import Link from "next/link";
import { history } from "@/lib/db/study-repository";
import { categoryLabel } from "@/lib/exam";
import { PracticeLauncher } from "@/components/practice-launcher";

export const dynamic = "force-dynamic";
export default function HistoryPage() {
  const sessions = history();
  return <div className="narrow-page"><span className="eyebrow">SESSÕES</span><h1>Histórico</h1><p className="intro">Volte às sessões em andamento ou reveja seus resultados.</p>{sessions.length === 0 ? <div className="empty">Você ainda não iniciou uma sessão. <PracticeLauncher label="Começar agora" className="text-link text-button" /></div> : <div className="history-list">{sessions.map((session) => <Link className="history-row" href={session.state === "active" ? `/practice/${session.id}` : `/results/${session.id}`} key={session.id}><div><strong>{categoryLabel(session.category)}</strong><small>{session.mode === "review" ? "Revisão" : "Cronometrado"} · {session.order.length} questões · {new Date(session.createdAt).toLocaleDateString("pt-BR")}</small></div><span>{session.state === "active" ? "Retomar →" : "Resultado →"}</span></Link>)}</div>}</div>;
}
