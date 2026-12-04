"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { categoryLabel, type CategoryFilter } from "@/lib/exam-public";

export function PracticeSetup() {
  const router = useRouter();
  const [category, setCategory] = useState<CategoryFilter>("all");
  const [mode, setMode] = useState<"review" | "timed">("review");
  const [ordering, setOrdering] = useState<"sequential" | "shuffled">("sequential");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const categories: CategoryFilter[] = ["all", "portugues", "legislacao-etica", "especificos"];
  async function submit(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setError("");
    try {
      const response = await fetch("/api/study/sessions", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ category, mode, ordering }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Não foi possível iniciar a sessão");
      router.push(result.url);
    } catch (cause) { setError((cause as Error).message); setBusy(false); }
  }
  return <form onSubmit={submit} className="setup-form">
    <fieldset><legend>Conteúdo</legend><div className="choice-grid">{categories.map((item) => <label className={`choice-card ${category === item ? "active" : ""}`} key={item}><input type="radio" name="category" checked={category === item} onChange={() => setCategory(item)} /><strong>{categoryLabel(item)}</strong><small>{item === "all" ? "70 questões" : item === "portugues" ? "20 questões" : item === "legislacao-etica" ? "10 questões, uma anulada" : "40 questões"}</small></label>)}</div></fieldset>
    <fieldset><legend>Modo</legend><div className="choice-grid two">{(["review", "timed"] as const).map((item) => <label className={`choice-card ${mode === item ? "active" : ""}`} key={item}><input type="radio" name="mode" checked={mode === item} onChange={() => setMode(item)} /><strong>{item === "review" ? "Revisão" : "Cronometrado"}</strong><small>{item === "review" ? "Gabarito após cada resposta" : "120 segundos por questão; resultado ao concluir"}</small></label>)}</div></fieldset>
    <fieldset><legend>Ordem</legend><div className="choice-grid two">{(["sequential", "shuffled"] as const).map((item) => <label className={`choice-card ${ordering === item ? "active" : ""}`} key={item}><input type="radio" name="ordering" checked={ordering === item} onChange={() => setOrdering(item)} /><strong>{item === "sequential" ? "Sequencial" : "Embaralhada"}</strong></label>)}</div></fieldset>
    <p className="muted">No modo cronometrado, fechar ou recarregar pausa no último tempo salvo. A questão 30 continua visível, sem entrar na precisão.</p>
    {error && <p className="error" role="alert">{error}</p>}
    <button className="button primary" type="submit" disabled={busy}>{busy ? "Iniciando…" : "Iniciar sessão"}</button>
  </form>;
}
