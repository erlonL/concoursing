import Link from "next/link";
import { dashboard, history } from "@/lib/db/study-repository";
import { ProgressSummary } from "@/components/progress-summary";
import { PracticeLauncher } from "@/components/practice-launcher";
import { categoryLabel } from "@/lib/exam";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const data = await dashboard();
  const sessions = history();
  const active = sessions.find((session) => session.state === "active");
  return <div className="home-page">
    <div className="breadcrumb">Início <span>›</span> TJ-RJ <span>›</span> Analista de Inteligência Artificial</div>
    <section className="home-intro" aria-labelledby="home-title">
      <h1 id="home-title">Prepare-se para a prova FGV de Analista de Inteligência Artificial</h1>
      <div className="exam-meta"><span>Prova <b>TJ-RJ · Tipo 1</b></span><span>Banco <b>70 questões</b></span><span>Gabarito <b>definitivo FGV</b></span></div>
      <p>Pratique as questões da prova, acompanhe sua cobertura e organize o que precisa revisar. Seu estudo fica salvo neste computador.</p>
    </section>
    <nav className="section-nav" aria-label="Seções desta página"><a href="#pratica">Prática</a><a href="#seu-estudo">Seu estudo</a><a href="#guia">Guia da prova</a></nav>
    <ProgressSummary data={data} />
    <section className="home-section" id="pratica"><span className="eyebrow">Prática</span><div className="practice-grid">
      <div className="surface-card"><div className="card-title"><span className="card-icon" aria-hidden="true">▤</span><h2>Banco de questões</h2></div><p>Revise as 70 questões da prova original, organizadas por área e com gabarito definitivo.</p><div className="card-bottom"><PracticeLauncher label="Escolher uma área →" className="text-link text-button" /></div></div>
      <div className="surface-card"><div className="card-title"><span className="card-icon" aria-hidden="true">↗</span><h2>Começar uma sessão</h2></div><p>Escolha revisão ou tempo cronometrado. Responda na ordem da prova ou embaralhe as questões.</p><div className="card-bottom"><PracticeLauncher label="Montar sessão" className="button primary" />{active && <Link href={`/practice/${active.id}`} className="resume-link">Retomar sessão em andamento →</Link>}</div></div>
    </div></section>
    <section className="home-section" id="seu-estudo"><span className="eyebrow">Seu estudo</span><div className="surface-card study-list">
      <Link href="/history" className="study-link"><span className="card-icon" aria-hidden="true">◷</span><div><strong>Histórico de sessões</strong><small>{sessions.length} {sessions.length === 1 ? "sessão registrada" : "sessões registradas"}</small></div><span className="chevron" aria-hidden="true">›</span></Link>
      <Link href="/saved" className="study-link"><span className="card-icon" aria-hidden="true">♧</span><div><strong>Questões salvas</strong><small>Questões marcadas para revisar depois</small></div><span className="chevron" aria-hidden="true">›</span></Link>
      <Link href="/notes" className="study-link"><span className="card-icon" aria-hidden="true">▧</span><div><strong>Notas de estudo</strong><small>Suas observações durante a prática</small></div><span className="chevron" aria-hidden="true">›</span></Link>
    </div></section>
    <section className="home-section" id="guia"><span className="eyebrow">Guia da prova</span><div className="surface-card guide-card"><h2>Estrutura do caderno</h2><p>As questões seguem as três áreas da prova. Selecione uma área na montagem da sessão para estudar com foco.</p><ul className="fact-list"><li><strong>{categoryLabel("portugues")}</strong><span>20 questões</span></li><li><strong>{categoryLabel("legislacao-etica")}</strong><span>10 questões</span></li><li><strong>{categoryLabel("especificos")}</strong><span>40 questões</span></li></ul><p className="muted">A questão 30 foi anulada pela FGV. Ela continua disponível para estudo, mas não conta na precisão. As 69 demais questões são pontuáveis.</p></div></section>
  </div>;
}
