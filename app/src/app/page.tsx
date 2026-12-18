"use client";

import Link from "next/link";
import { dashboard, history } from "@/lib/study-repository";
import { ProgressSummary } from "@/components/progress-summary";
import { Typewriter } from "@/components/typewriter";
import { PracticeLauncher } from "@/components/practice-launcher";
import { SessionPreferences } from "@/components/session-preferences";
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
    </section>
    {study && <ProgressSummary data={study.data} />}
    <section className="home-section" id="pratica"><span className="eyebrow">Prática</span><div className="practice-grid">
      <SessionPreferences />
      <div className="surface-card"><div className="card-title"><span className="card-icon" aria-hidden="true">↗</span><h2>Começar uma sessão</h2></div><div className="card-bottom"><PracticeLauncher label="Montar sessão" className="button primary" />{active && <Link href={practiceUrl(active.id)} className="resume-link">ou retomar sessão →</Link>}</div></div>
    </div></section>
    <section className="home-section exam-section" aria-labelledby="exam-eyebrow">
      <span className="eyebrow" id="exam-eyebrow">Prova escolhida</span>
      <div className="exam-card">
        <h2>Analista de Inteligência Artificial</h2>
        <p className="exam-card-meta">FGV · TJ-RJ · Analista Judiciário · Tipo 1 · Turno Tarde · 2026</p>
        <div className="exam-card-links">
          <a className="exam-card-link" href="https://conhecimento.fgv.br/sites/default/files/concursos/analista-judiciario-tecnologia-da-informacao-analista-de-inteligencia-artificial-ns-a15-analistaia-tipo-1.pdf" target="_blank" rel="noopener noreferrer">Prova (FGV) <span aria-hidden="true">↗</span></a>
          <a className="exam-card-link" href="https://conhecimento.fgv.br/sites/default/files/concursos/tjrj-analista-gabarito-definitivo.pdf" target="_blank" rel="noopener noreferrer">Gabarito definitivo (FGV) <span aria-hidden="true">↗</span></a>
        </div>
      </div>
    </section>
    <section className="home-section" id="seu-estudo"><span className="eyebrow">Seu estudo</span><div className="surface-card study-list">
      <Link href="/history" className="study-link"><span className="card-icon" aria-hidden="true">◷</span><div><strong>Histórico de sessões</strong><small>{sessions.length} {sessions.length === 1 ? "sessão registrada" : "sessões registradas"}</small></div><span className="chevron" aria-hidden="true">›</span></Link>
      <Link href="/saved" className="study-link"><span className="card-icon" aria-hidden="true"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round"><path d="M6 4h12v17l-6-4-6 4V4Z" /></svg></span><div><strong>Questões salvas</strong><small>Questões marcadas para revisar depois</small></div><span className="chevron" aria-hidden="true">›</span></Link>
      <Link href="/notes" className="study-link"><span className="card-icon" aria-hidden="true">▧</span><div><strong>Notas de estudo</strong><small>Suas observações durante a prática</small></div><span className="chevron" aria-hidden="true">›</span></Link>
    </div></section>
  </div>;
}
