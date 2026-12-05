import { history } from "@/lib/db/study-repository";
import { categoryLabel } from "@/lib/exam";
import { HistoryList } from "@/components/history-list";

export const dynamic = "force-dynamic";
export default function HistoryPage() {
  const sessions = history();
  return <div className="narrow-page"><span className="eyebrow">SESSÕES</span><h1>Histórico</h1><p className="intro">Retome seus estudos, encerre sessões em andamento ou consulte os resultados.</p><HistoryList entries={sessions.map((session) => ({ id: session.id, title: categoryLabel(session.category), active: session.state === "active", details: `${session.mode === "review" ? "Revisão" : `Cronometrado · ${session.secondsPerQuestion} s/questão`} · ${session.order.length} questões · ${new Date(session.createdAt).toLocaleDateString("pt-BR")}` }))} /></div>;
}
