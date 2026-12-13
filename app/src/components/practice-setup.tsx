"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { studyFetch } from "@/lib/study-api";
import { categoryLabel, questionCounts, type CategoryFilter } from "@/lib/exam-public";

function countPresets(max: number): number[] {
  const list = max <= 10 ? [1, 3, 5] : max <= 25 ? Array.from({ length: Math.floor(max / 5) }, (_, i) => (i + 1) * 5) : [5, 10, 25, 50];
  return [...new Set([...list.filter((n) => n < max), max])];
}

export function PracticeSetup() {
  const router = useRouter();
  const [category, setCategory] = useState<CategoryFilter>("all");
  const [mode, setMode] = useState<"review" | "timed">("review");
  const [ordering] = useState<"sequential" | "shuffled">("sequential");
  const [secondsPerQuestion, setSecondsPerQuestion] = useState(120);
  const [count, setCount] = useState(questionCounts.all);
  const available = questionCounts[category];
  const [custom, setCustom] = useState(false);
  const presets = countPresets(available);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const categories: CategoryFilter[] = ["all", "portugues", "legislacao-etica", "especificos"];
  async function submit(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setError("");
    try {
      const response = await studyFetch("/api/study/sessions", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ category, mode, ordering, count, secondsPerQuestion }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Não foi possível iniciar a sessão");
      router.push(result.url);
    } catch (cause) { setError((cause as Error).message); setBusy(false); }
  }
  return <form onSubmit={submit} className="setup-form">
    <fieldset><legend>Conteúdo</legend><div className="choice-grid">{categories.map((item) => <label className={`choice-card ${category === item ? "active" : ""}`} key={item}><input type="radio" name="category" checked={category === item} onChange={() => { setCategory(item); if (custom && !Number.isNaN(count)) setCount(Math.min(count, questionCounts[item])); else { setCount(questionCounts[item]); setCustom(false); } }} /><strong>{categoryLabel(item)}</strong><small>{questionCounts[item]} questões</small></label>)}</div></fieldset>
    <div className="session-count"><label id="question-count-label">Quantidade de questões</label><div className="count-options" role="radiogroup" aria-labelledby="question-count-label">{presets.map((n) => <button type="button" role="radio" aria-checked={!custom && count === n} className={`count-option ${!custom && count === n ? "active" : ""}`} key={n} onClick={() => { setCustom(false); setCount(n); }}>{n}</button>)}<input id="question-count" className={`count-option count-custom ${custom ? "active" : ""}`} aria-label="Quantidade personalizada" placeholder="Personalizado" type="number" inputMode="numeric" min={1} max={available} step={1} required={custom} value={custom && !Number.isNaN(count) ? count : ""} onFocus={() => { if (!custom) { setCustom(true); setCount(Number.NaN); } }} onChange={(event) => { setCustom(true); setCount(event.target.valueAsNumber); }} onBlur={() => { if (Number.isNaN(count)) { setCustom(false); setCount(available); } }} /></div></div>
    <fieldset><legend>Modo</legend><div className="choice-grid two">{(["review", "timed"] as const).map((item) => <label className={`choice-card ${mode === item ? "active" : ""}`} key={item}><input type="radio" name="mode" checked={mode === item} onChange={() => setMode(item)} /><strong>{item === "review" ? "Revisão" : "Cronometrado"}</strong><small>{item === "review" ? "Gabarito após cada resposta" : "Tempo por questão configurável; resultado ao concluir"}</small></label>)}</div></fieldset>
    {mode === "timed" && <div className="session-count"><label htmlFor="seconds-per-question">Tempo por questão (segundos)</label><input id="seconds-per-question" type="number" min={1} max={3600} step={1} required value={Number.isNaN(secondsPerQuestion) ? "" : secondsPerQuestion} onChange={(event) => setSecondsPerQuestion(event.target.valueAsNumber)} /></div>}
    {error && <p className="error" role="alert">{error}</p>}
    <button className="button primary" type="submit" disabled={busy}>{busy ? "Iniciando…" : "Iniciar sessão"}</button>
  </form>;
}
