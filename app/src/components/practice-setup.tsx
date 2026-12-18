"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { studyFetch } from "@/lib/study-api";
import { loadPreferences } from "@/lib/preferences";
import { categoryLabel, questionCounts, type CategoryFilter, type Priority } from "@/lib/exam-public";

type Pools = Record<CategoryFilter, Record<Priority, number>>;

function countPresets(max: number): number[] {
  const list = max <= 10 ? [1, 3, 5] : max <= 25 ? Array.from({ length: Math.floor(max / 5) }, (_, i) => (i + 1) * 5) : [5, 10, 25, 50];
  return [...new Set([...list.filter((n) => n < max), max])];
}

export function PracticeSetup() {
  const router = useRouter();
  const [category, setCategory] = useState<CategoryFilter>("all");
  const [priority, setPriority] = useState<Priority>("unseen");
  // Question pools depend on what is stored in this browser, so they load after mount.
  const [pools, setPools] = useState<Pools | null>(null);
  // Only mounted once the dialog opens in the browser, so reading storage here cannot mismatch the server render.
  const [mode] = useState<"review" | "timed">(() => loadPreferences().mode);
  const [ordering] = useState<"sequential" | "shuffled">("sequential");
  const [secondsPerQuestion, setSecondsPerQuestion] = useState(() => loadPreferences().secondsPerQuestion);
  const [count, setCount] = useState(questionCounts.all);
  const [custom, setCustom] = useState(false);
  const poolSize = (pick: Pools | null, from: CategoryFilter, by: Priority) => pick ? pick[from][by] : questionCounts[from];
  const available = poolSize(pools, category, priority);
  const presets = countPresets(available);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const categories: CategoryFilter[] = ["all", "portugues", "legislacao-etica", "especificos"];
  useEffect(() => {
    let active = true;
    studyFetch("/api/study/pools").then((response) => response.json()).then((loaded: Pools) => {
      if (!active) return;
      // Starts from the saved preferences; a priority with nothing left to offer falls back to any question.
      const saved = loadPreferences();
      const start: Priority = loaded.all[saved.priority] > 0 ? saved.priority : "random";
      setPools(loaded); setPriority(start); setCount(loaded.all[start]);
    }).catch(() => {});
    return () => { active = false; };
  }, []);
  // Keeps a typed custom quantity within the new pool; otherwise selects the whole pool.
  function rescope(nextCategory: CategoryFilter, nextPriority: Priority) {
    const max = poolSize(pools, nextCategory, nextPriority);
    setCategory(nextCategory); setPriority(nextPriority);
    if (custom && !Number.isNaN(count)) setCount(Math.min(count, max)); else { setCount(max); setCustom(false); }
  }
  async function submit(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setError("");
    try {
      const response = await studyFetch("/api/study/sessions", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ category, priority, mode, ordering, count, secondsPerQuestion }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Não foi possível iniciar a sessão");
      router.push(result.url);
    } catch (cause) { setError((cause as Error).message); setBusy(false); }
  }
  return <form onSubmit={submit} className="setup-form">
    <fieldset><legend>Conteúdo</legend><div className="choice-grid">{categories.map((item) => <label className={`choice-card ${category === item ? "active" : ""}`} key={item}><input type="radio" name="category" checked={category === item} onChange={() => rescope(item, priority)} /><strong>{categoryLabel(item)}</strong><small>{poolSize(pools, item, priority)} questões</small></label>)}</div></fieldset>
    <div className="session-count"><label id="question-count-label">Quantidade de questões</label><div className="count-options" role="radiogroup" aria-labelledby="question-count-label">{presets.map((n) => <button type="button" role="radio" aria-checked={!custom && count === n} className={`count-option ${!custom && count === n ? "active" : ""}`} key={n} onClick={() => { setCustom(false); setCount(n); }}>{n}</button>)}<input id="question-count" className={`count-option count-custom ${custom ? "active" : ""}`} aria-label="Quantidade personalizada" placeholder="Personalizado" type="number" inputMode="numeric" min={1} max={available} step={1} required={custom} value={custom && !Number.isNaN(count) ? count : ""} onFocus={() => { if (!custom) { setCustom(true); setCount(Number.NaN); } }} onChange={(event) => { setCustom(true); setCount(event.target.valueAsNumber); }} onBlur={() => { if (Number.isNaN(count)) { setCustom(false); setCount(available); } }} /></div></div>
    {mode === "timed" && <div className="session-count"><label htmlFor="seconds-per-question">Tempo por questão (segundos)</label><input id="seconds-per-question" type="number" min={1} max={3600} step={1} required value={Number.isNaN(secondsPerQuestion) ? "" : secondsPerQuestion} onChange={(event) => setSecondsPerQuestion(event.target.valueAsNumber)} /></div>}
    {available < 1 && <p className="muted" role="status">{priority === "missed" ? "Você não tem questões erradas nesta área." : "Você já respondeu todas as questões desta área."} Escolha outra área ou prioridade.</p>}
    {error && <p className="error" role="alert">{error}</p>}
    <button className="button primary" type="submit" disabled={busy || available < 1}>{busy ? "Iniciando…" : "Iniciar sessão"}</button>
  </form>;
}
