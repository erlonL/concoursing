"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { QuestionCard } from "./question-card";
import { QuestionTools } from "./question-tools";
import { displayedRemaining } from "@/lib/timer";
import type { Letter } from "@/lib/exam-public";
import type { sessionView } from "@/lib/db/study-repository";

type View = ReturnType<typeof sessionView>;

export function PracticeRunner({ initial }: { initial: View }) {
  const router = useRouter();
  const [view, setView] = useState(initial);
  const [selected, setSelected] = useState<Letter | null>(initial.response?.choice ?? null);
  const [remaining, setRemaining] = useState(initial.session.remainingSeconds);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [error, setError] = useState("");
  const clock = useRef({ base: initial.session.remainingSeconds, startedAt: 0, lastSaved: initial.session.remainingSeconds });

  async function post(operation: string, payload: object): Promise<View & { url?: string }> {
    const result = await fetch(`/api/study/sessions/${view.session.id}/${operation}`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload),
    });
    const data = await result.json();
    if (!result.ok) throw new Error(data.error ?? "Não foi possível salvar a sessão");
    return data;
  }
  function adopt(next: View) {
    if (next.session.state === "completed") { router.push(`/results/${next.session.id}`); return; }
    setView(next);
    setSelected(next.response?.choice ?? null);
    setRemaining(next.session.remainingSeconds);
  }
  async function answer(choice: Letter | null, autoAdvance = false) {
    if (!view.question || busyRef.current) return;
    busyRef.current = true; setBusy(true); setError("");
    try {
      const answered = await post("answer", { questionId: view.question.id, choice, actionId: crypto.randomUUID() });
      if (autoAdvance) {
        const advanced = await post("advance", {});
        adopt(advanced);
      } else adopt(answered);
    } catch (cause) { setError((cause as Error).message); }
    finally { busyRef.current = false; setBusy(false); }
  }
  async function advance() {
    if (busyRef.current) return;
    busyRef.current = true; setBusy(true); setError("");
    try { adopt(await post("advance", {})); }
    catch (cause) { setError((cause as Error).message); }
    finally { busyRef.current = false; setBusy(false); }
  }
  async function finish() {
    if (busyRef.current) return;
    busyRef.current = true; setBusy(true); setError("");
    try { const result = await post("finish", {}); router.push(result.url ?? `/results/${view.session.id}`); }
    catch (cause) { setError((cause as Error).message); busyRef.current = false; setBusy(false); }
  }

  useEffect(() => {
    if (view.session.mode !== "timed" || view.session.state !== "active" || !view.question || view.response) return;
    const questionId = view.question.id;
    clock.current = { base: view.session.remainingSeconds, startedAt: performance.now(), lastSaved: view.session.remainingSeconds };
    setRemaining(view.session.remainingSeconds);
    function current() { return displayedRemaining(clock.current.base, performance.now() - clock.current.startedAt); }
    function persist() {
      const seconds = current();
      if (seconds >= clock.current.lastSaved) return;
      clock.current.lastSaved = seconds;
      fetch(`/api/study/sessions/${view.session.id}/timer`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ questionId, remainingSeconds: seconds }), keepalive: true,
      }).catch(() => {});
    }
    const interval = window.setInterval(() => {
      const seconds = current(); setRemaining(seconds);
      if (seconds <= 0) { window.clearInterval(interval); void answer(null, true); }
      else if (clock.current.lastSaved - seconds >= 5) persist();
    }, 250);
    const onVisibility = () => { if (document.visibilityState === "hidden") persist(); };
    const onPageHide = () => {
      const seconds = current();
      navigator.sendBeacon(`/api/study/sessions/${view.session.id}/timer`, new Blob([
        JSON.stringify({ questionId, remainingSeconds: seconds }),
      ], { type: "application/json" }));
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", onPageHide);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", onPageHide);
    };
  // Changing question or answer resets the clock; the closure uses the session ID from that render.
  }, [view.session.id, view.question?.id, view.response?.choice, view.session.state]);

  const question = view.question;
  if (!question) return <p>Carregando resultado…</p>;
  const answered = Boolean(view.response);
  const answerTone = view.session.mode === "timed" || question.keyStatus === "annulled"
    ? "neutral"
    : view.response?.result === "correct" ? "success" : "error";
  return <div className="runner-layout">
    <div>
      <div className="runner-top"><div><span className="eyebrow">{view.session.mode === "review" ? "Modo revisão" : "Modo cronometrado"}</span><h1>{view.categoryLabel}</h1><p>Questão {view.session.position + 1} de {view.session.order.length} · {view.answeredCount} respondidas</p></div>
        {view.session.mode === "timed" && <div className={`timer ${remaining <= 15 ? "urgent" : ""}`} role="timer" aria-label="Tempo restante">{Math.floor(remaining / 60)}:{String(remaining % 60).padStart(2, "0")}</div>}
      </div>
      <QuestionCard question={question} selected={selected} onSelect={setSelected} disabled={answered || busy} showKey={view.session.mode === "review" && answered} />
      {answered && <div className={`answer-state ${answerTone}`} role="status">{view.session.mode === "timed" ? "Resposta registrada. O gabarito aparece no resultado." : question.keyStatus === "annulled" ? "Questão anulada: sua escolha foi salva sem pontuação." : view.response?.result === "correct" ? "Resposta correta." : "Resposta incorreta. Confira o gabarito FGV acima."}</div>}
      {error && <p className="error" role="alert">{error}</p>}
      <div className="actions">
        {!answered ? <button className="button primary" disabled={!selected || busy} onClick={() => void answer(selected)}>Confirmar resposta</button> : <button className="button primary" disabled={busy} onClick={() => void advance()}>{view.session.position + 1 === view.session.order.length ? "Ver resultado" : "Próxima questão"}</button>}
        <button className="button secondary" disabled={busy} onClick={() => void finish()}>Encerrar sessão</button>
      </div>
    </div>
    <aside className="study-sidebar"><QuestionTools key={question.id} questionId={question.id} /><div className="sidebar-tip"><strong>Sobre a pontuação</strong><p>Precisão = acertos / questões pontuáveis respondidas. A questão 30 não entra em acertos ou erros.</p></div></aside>
  </div>;
}
