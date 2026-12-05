"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { categoryLabel, questionCounts, type CategoryFilter } from "@/lib/exam-public";

export function PracticeSetup() {
  const router = useRouter();
  const [category, setCategory] = useState<CategoryFilter>("all");
  const [mode, setMode] = useState<"review" | "timed">("review");
  const [ordering, setOrdering] = useState<"sequential" | "shuffled">("sequential");
  const [secondsPerQuestion, setSecondsPerQuestion] = useState(120);
  const [count, setCount] = useState(questionCounts.all);
  const available = questionCounts[category];
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const categories: CategoryFilter[] = ["all", "portugues", "legislacao-etica", "especificos"];
  async function submit(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setError("");
    try {
      const response = await fetch("/api/study/sessions", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ category, mode, ordering, count, secondsPerQuestion }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Não foi possível iniciar a sessão");
      router.push(result.url);
    } catch (cause) { setError((cause as Error).message); setBusy(false); }
  }
  return <form onSubmit={submit} className="setup-form">
    <fieldset><legend>Conteúdo</legend><div className="choice-grid">{categories.map((item) => <label className={`choice-card ${category === item ? "active" : ""}`} key={item}><input type="radio" name="category" checked={category === item} onChange={() => { setCategory(item); setCount(questionCounts[item]); }} /><strong>{categoryLabel(item)}</strong><small>{questionCounts[item]} questões</small></label>)}</div></fieldset>
    <div className="session-count"><label htmlFor="question-count">Quantidade de questões</label><input id="question-count" type="number" min={1} max={available} step={1} required value={Number.isNaN(count) ? "" : count} onChange={(event) => setCount(event.target.valueAsNumber)} /><p className="muted">De 1 a {available}. Ao escolher menos, as questões são sorteadas dentro da área selecionada.</p></div>
    <fieldset><legend>Modo</legend><div className="choice-grid two">{(["review", "timed"] as const).map((item) => <label className={`choice-card ${mode === item ? "active" : ""}`} key={item}><input type="radio" name="mode" checked={mode === item} onChange={() => setMode(item)} /><strong>{item === "review" ? "Revisão" : "Cronometrado"}</strong><small>{item === "review" ? "Gabarito após cada resposta" : "Tempo por questão configurável; resultado ao concluir"}</small></label>)}</div></fieldset>
    {mode === "timed" && <div className="session-count"><label htmlFor="seconds-per-question">Tempo por questão (segundos)</label><input id="seconds-per-question" type="number" min={1} max={3600} step={1} required value={Number.isNaN(secondsPerQuestion) ? "" : secondsPerQuestion} onChange={(event) => setSecondsPerQuestion(event.target.valueAsNumber)} /><p className="muted">De 1 a 3600 segundos. O mesmo limite vale para cada questão desta sessão.</p></div>}
    <fieldset><legend>Sequência das questões</legend><div className="choice-grid two">{(["sequential", "shuffled"] as const).map((item) => <label className={`choice-card ${ordering === item ? "active" : ""}`} key={item}><input type="radio" name="ordering" checked={ordering === item} onChange={() => setOrdering(item)} /><strong>{item === "sequential" ? "Ordem da prova" : "Embaralhada"}</strong><small>{item === "sequential" ? "Questões na sequência original da prova" : "Questões em uma sequência aleatória"}</small></label>)}</div></fieldset>
    <p className="muted">Essa escolha muda a sequência das questões. As alternativas (A–E) são sempre embaralhadas dentro de cada questão.</p>
    <p className="muted">O tempo de cada questão é registrado até confirmar a resposta. Ao sair ou recarregar, a contagem retoma do último registro salvo.</p>
    {error && <p className="error" role="alert">{error}</p>}
    <button className="button primary" type="submit" disabled={busy}>{busy ? "Iniciando…" : "Iniciar sessão"}</button>
  </form>;
}
