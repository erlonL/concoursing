"use client";

import Link from "next/link";
import { dashboard, history } from "@/lib/study-repository";
import { ProgressSummary } from "@/components/progress-summary";
import { Typewriter } from "@/components/typewriter";
import { PracticeLauncher } from "@/components/practice-launcher";
import { categoryLabel } from "@/lib/exam";
import { practiceUrl } from "@/lib/paths";
import { useClientValue } from "@/lib/use-client-value";

const headlinePhrases = ["Concursando e vai tomando...", "Estudando e vai passando...", "Praticando e vai aprendendo...", "Errando e vai acertando...", "Revisando e vai lembrando..."];

export default function HomePage() {
  const study = useClientValue(() => ({ data: dashboard(), sessions: history() }));
  const sessions = study?.sessions ?? [];
  const active = sessions.find((session) => session.state === "active");
  return <div className="home-page">
    <section className="home-intro" aria-labelledby="home-title">
      <h1 id="home-title"><Typewriter phrases={headlinePhrases} /></h1>
      <p>Pratique questões, acompanhe seu desempenho e organize o que precisa revisar.</p>
      <p>Tudo salvo localmente, neste navegador.</p>
      <div className="exam-meta"><span>Banco <b>69 questões · 1 Prova</b></span></div>
    </section>
    <nav className="section-nav" aria-label="Seções desta página"><a href="#pratica">Prática</a><a href="#seu-estudo">Seu estudo</a><a href="#guia">Objetivo de estudo</a></nav>
    {study && <ProgressSummary data={study.data} />}
    <section className="home-section" id="pratica"><span className="eyebrow">Prática</span><div className="practice-grid">
      <div className="surface-card"><div className="card-title"><span className="card-icon" aria-hidden="true">▤</span><h2>Banco de questões</h2></div><p>Revise questões da prova.</p><div className="card-bottom"><PracticeLauncher label="Escolher uma área →" className="text-link text-button" /></div></div>
      <div className="surface-card"><div className="card-title"><span className="card-icon" aria-hidden="true">↗</span><h2>Começar uma sessão</h2></div><p>Responda questões da prova. Cronometrado ou em modo de revisão.</p><div className="card-bottom"><PracticeLauncher label="Montar sessão" className="button primary" />{active && <Link href={practiceUrl(active.id)} className="resume-link">ou retomar sessão →</Link>}</div></div>
    </div></section>
    <section className="home-section" id="seu-estudo"><span className="eyebrow">Seu estudo</span><div className="surface-card study-list">
      <Link href="/history" className="study-link"><span className="card-icon" aria-hidden="true">◷</span><div><strong>Histórico de sessões</strong><small>{sessions.length} {sessions.length === 1 ? "sessão registrada" : "sessões registradas"}</small></div><span className="chevron" aria-hidden="true">›</span></Link>
      <Link href="/saved" className="study-link"><span className="card-icon" aria-hidden="true">♧</span><div><strong>Questões salvas</strong><small>Questões marcadas para revisar depois</small></div><span className="chevron" aria-hidden="true">›</span></Link>
      <Link href="/notes" className="study-link"><span className="card-icon" aria-hidden="true">▧</span><div><strong>Notas de estudo</strong><small>Suas observações durante a prática</small></div><span className="chevron" aria-hidden="true">›</span></Link>
    </div></section>
    <section className="home-section" id="guia"><span className="eyebrow">Objetivo de estudo</span><div className="surface-card guide-card"><h2>Analista de Inteligência Artificial</h2><ul className="fact-list"><li><strong>{categoryLabel("portugues")}</strong><span>20 questões</span></li><li><strong>{categoryLabel("legislacao-etica")}</strong><span>9 questões</span></li><li><strong>{categoryLabel("especificos")}</strong><span>40 questões</span></li></ul></div></section>
  </div>;
}
