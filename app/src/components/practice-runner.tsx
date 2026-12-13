"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { QuestionCard } from "./question-card";
import { QuestionTools } from "./question-tools";
import { AgentStatus } from "./agent-status";
import { studyFetch } from "@/lib/study-api";
import { resultsUrl } from "@/lib/paths";
import type { Letter } from "@/lib/exam-public";
import type { sessionView } from "@/lib/study-repository";

type View = ReturnType<typeof sessionView>;

export function PracticeRunner({ initial }: { initial: View }) {
  const router = useRouter();
  const [view, setView] = useState(initial);
  const [selected, setSelected] = useState<Letter | null>(initial.response?.choice ?? null);
  const [remaining, setRemaining] = useState(initial.session.remainingSeconds);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [error, setError] = useState("");
  const clock = useRef({ baseMs: initial.session.questionElapsedMs, startedAt: 0, running: false, lastSentMs: initial.session.questionElapsedMs });
  function elapsedNow(): number {
    const elapsed = Math.floor(clock.current.baseMs + (clock.current.running ? Math.max(0, performance.now() - clock.current.startedAt) : 0));
    return view.session.mode === "timed" ? Math.min(elapsed, view.session.secondsPerQuestion * 1000) : elapsed;
  }

  async function post(operation: string, payload: object): Promise<View & { url?: string }> {
    const result = await studyFetch(`/api/study/sessions/${view.session.id}/${operation}`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload),
    });
    const data = await result.json();
    if (!result.ok) throw new Error(data.error ?? "Não foi possível salvar a sessão");
    return data;
  }
  function adopt(next: View) {
    if (next.session.state === "completed") { router.push(resultsUrl(next.session.id)); return; }
    setView(next);
    setSelected(next.response?.choice ?? null);
    setRemaining(next.session.remainingSeconds);
  }
  async function answer(choice: Letter | null, autoAdvance = false) {
    if (!view.question || busyRef.current) return;
    busyRef.current = true; setBusy(true); setError("");
    try {
      const answered = await post("answer", { questionId: view.question.id, choice, actionId: crypto.randomUUID(), elapsedMilliseconds: elapsedNow() });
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
    try { const result = await post("finish", view.question ? { questionId: view.question.id, elapsedMilliseconds: elapsedNow() } : {}); router.push(result.url ?? resultsUrl(view.session.id)); }
    catch (cause) { setError((cause as Error).message); busyRef.current = false; setBusy(false); }
  }

  useEffect(() => {
    if (view.session.state !== "active" || !view.question || view.response) return;
    const questionId = view.question.id;
    const endpoint = `/api/study/sessions/${view.session.id}/timer`;
    let live = true;
    clock.current = { baseMs: view.session.questionElapsedMs, startedAt: performance.now(), running: true, lastSentMs: view.session.questionElapsedMs };
    function current() {
      const elapsed = Math.floor(clock.current.baseMs + Math.max(0, performance.now() - clock.current.startedAt));
      return view.session.mode === "timed" ? Math.min(elapsed, view.session.secondsPerQuestion * 1000) : elapsed;
    }
    function persist() {
      const elapsedMilliseconds = current();
      clock.current.lastSentMs = elapsedMilliseconds;
      studyFetch(endpoint, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ questionId, elapsedMilliseconds }), keepalive: true,
      }).then((response) => { if (!response.ok && response.status !== 409) throw new Error(); })
        .catch(() => { if (live) { clock.current.lastSentMs = -5000; setError("Não foi possível salvar o tempo. Tentando novamente…"); } });
    }
    const interval = window.setInterval(() => {
      const elapsed = current();
      const seconds = Math.max(0, view.session.secondsPerQuestion - Math.floor(elapsed / 1000));
      setRemaining(seconds);
      if (view.session.mode === "timed" && seconds <= 0) { window.clearInterval(interval); void answer(null, true); }
      else if (elapsed - clock.current.lastSentMs >= 5000) persist();
    }, 250);
    const onVisibility = () => { if (document.visibilityState === "hidden") persist(); };
    const onPageHide = () => {
      void studyFetch(endpoint, { method: "POST", body: JSON.stringify({ questionId, elapsedMilliseconds: current() }) });
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", onPageHide);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", onPageHide);
      persist();
      const elapsed = current();
      clock.current = { baseMs: elapsed, startedAt: 0, running: false, lastSentMs: elapsed };
      live = false;
    };
  // The clock is cumulative for this question and freezes after its response.
  }, [view.session.id, view.question?.id, Boolean(view.response), view.session.state]);

  const question = view.question;
  if (!question) return <p>Carregando resultado…</p>;
  const answered = Boolean(view.response);
  const answerTone = view.session.mode === "timed"
    ? "neutral"
    : view.response?.result === "correct" ? "success" : "error";
  return <div>
      <div className="runner-top"><div><span className="eyebrow">{view.session.mode === "review" ? "Modo revisão" : "Modo cronometrado"}</span><h1>{view.categoryLabel}</h1><p>Questão {view.session.position + 1} de {view.session.order.length}</p></div>
        {view.session.mode === "timed" && <div className={`timer ${remaining <= 15 ? "urgent" : ""}`} role="timer" aria-label="Tempo restante">{Math.floor(remaining / 60)}:{String(remaining % 60).padStart(2, "0")}</div>}
      </div>
    <div className="runner-layout">
    <div>
      <QuestionCard key={question.id} question={question} selected={selected} onSelect={setSelected} disabled={answered || busy} showKey={view.session.mode === "review" && answered} />
      {answered && (view.session.mode === "timed"
        ? <div className={`answer-state ${answerTone}`} role="status">Resposta registrada. O gabarito aparece no resultado.</div>
        : <p className="sr-only" role="status">{view.response?.result === "correct" ? "Resposta correta." : "Resposta incorreta."}</p>)}
      {error && <p className="error" role="alert">{error}</p>}
      <div className="actions">
        {!answered ? <button className="button primary" disabled={!selected || busy} onClick={() => void answer(selected)}>Confirmar resposta</button> : <button className="button primary" disabled={busy} onClick={() => void advance()}>{view.session.position + 1 === view.session.order.length ? "Ver resultado" : "Próxima questão"}</button>}
        <button className="button secondary" disabled={busy} onClick={() => void finish()}>Encerrar sessão</button>
      </div>
    </div>
    <aside className="study-sidebar"><QuestionTools key={`${view.session.id}:${question.id}`} sessionId={view.session.id} questionId={question.id} /><AgentStatus /></aside>
    </div>
  </div>;
}
