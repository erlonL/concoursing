"use client";

import { useEffect, useState } from "react";
import { modeLabels, priorityLabels, type Priority } from "@/lib/exam-public";
import { MAX_SECONDS } from "@/lib/timer";
import { defaultPreferences, isValidSeconds, loadPreferences, savePreferences, type PracticeMode, type Preferences } from "@/lib/preferences";

const priorities: Priority[] = ["unseen", "missed", "random"];
const modes: PracticeMode[] = ["review", "timed"];

/** Choices that every new session starts from; saved in this browser as soon as they change. */
export function SessionPreferences() {
  const [preferences, setPreferences] = useState<Preferences>(defaultPreferences);
  // Saved choices live in the browser, so they are read after mount to keep the first render identical to the server's.
  // The field is kept as typed text, so it can be empty mid-edit without saving an invalid value.
  const [seconds, setSeconds] = useState(String(defaultPreferences.secondsPerQuestion));
  useEffect(() => { const saved = loadPreferences(); setPreferences(saved); setSeconds(String(saved.secondsPerQuestion)); }, []);
  function change(next: Preferences) { setPreferences(next); savePreferences(next); }
  return <details className="surface-card session-preferences">
    <summary className="card-title"><span className="card-icon" aria-hidden="true">⚙</span><h2>Preferências</h2></summary>
    <fieldset><legend>Priorizar</legend><div className="choice-grid three">{priorities.map((item) => <label className={`choice-card ${preferences.priority === item ? "active" : ""}`} key={item}><input type="radio" name="preferred-priority" checked={preferences.priority === item} onChange={() => change({ ...preferences, priority: item })} /><strong>{priorityLabels[item].title}</strong></label>)}</div><p className="choice-hint">{priorityLabels[preferences.priority].hint}</p></fieldset>
    <fieldset><legend>Modo</legend><div className={`choice-grid two ${preferences.mode === "timed" ? "with-seconds" : ""}`}>{modes.map((item) => <label className={`choice-card ${preferences.mode === item ? "active" : ""}`} key={item}><input type="radio" name="preferred-mode" checked={preferences.mode === item} onChange={() => change({ ...preferences, mode: item })} /><strong>{modeLabels[item].title}</strong>{item === "timed" && preferences.mode === "timed" && <span className="inline-seconds"><input type="number" inputMode="numeric" aria-label="Tempo por questão (segundos)" min={1} max={MAX_SECONDS} step={1} value={seconds} onChange={(event) => { setSeconds(event.target.value); const value = event.target.valueAsNumber; if (isValidSeconds(value)) change({ ...preferences, secondsPerQuestion: value }); }} onBlur={() => setSeconds(String(preferences.secondsPerQuestion))} /> s</span>}</label>)}</div><p className="choice-hint">{modeLabels[preferences.mode].hint}</p></fieldset>
  </details>;
}
