"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AGENT_ENABLED, AgentError, getThread, openThread, sendMessage, useAgentStatus, type KeyContext, type Thread, type Turn } from "@/lib/agent-client";
import { withMarkup } from "@/lib/agent-markup";
import { letters } from "@/lib/exam-public";
import type { PublicQuestion } from "@/lib/exam";

const ERRORS: Record<string, string> = {
  agent_unavailable: "Não foi possível falar com o agente.",
  thread_busy: "Já há uma resposta em andamento nesta conversa.",
  cli_unavailable: "O Claude CLI não foi encontrado neste computador.",
  timeout: "A resposta demorou demais.",
  provider_failed: "O Claude falhou ao responder.",
  provider_bad_stream: "O Claude enviou uma resposta inválida.",
  limit_reached: "O limite de uso da assinatura foi atingido.",
};
const errorText = (kind: string) => ERRORS[kind] ?? "Não foi possível enviar esta mensagem.";

/** Frozen on first creation by the agent: the question only, never the key. */
function toThreadCreate(question: PublicQuestion, revision: string) {
  return {
    revision,
    question_id: question.id,
    stem: withMarkup(question.stem, question.marks.stem),
    alternatives: letters.map((label) => ({ label, text: withMarkup(question.options[label], question.marks[label]) })),
  };
}

type Pending = { key: string; text: string };

/**
 * Debate chat for one question. What the learner can see about the key is passed with every
 * message (`keyContext`), so the agent discusses the answer only while it is visible.
 */
export function AgentChat({ question, keyContext }: { question: PublicQuestion; keyContext: KeyContext }) {
  if (!AGENT_ENABLED) return null;
  return <AgentChatPanel question={question} keyContext={keyContext} />;
}

function AgentChatPanel({ question, keyContext }: { question: PublicQuestion; keyContext: KeyContext }) {
  const status = useAgentStatus();
  const [thread, setThread] = useState<Thread | null>(null);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState<Pending | null>(null);
  const [streaming, setStreaming] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abort = useRef<AbortController | null>(null);
  const latestKey = useRef(keyContext);
  const latestQuestion = useRef(question);
  latestQuestion.current = question;
  const end = useRef<HTMLDivElement>(null);
  latestKey.current = keyContext;

  useEffect(() => {
    if (status !== "available") return;
    const controller = new AbortController();
    openThread(toThreadCreate(latestQuestion.current, latestQuestion.current.revision), controller.signal)
      .then((opened) => { setThread(opened); setTurns(opened.turns ?? []); })
      .catch((cause) => { if (!controller.signal.aborted) setError(cause instanceof AgentError ? cause.kind : "agent_unavailable"); });
    return () => controller.abort();
  }, [status, question.id]);

  useEffect(() => () => abort.current?.abort(), []);
  useEffect(() => { end.current?.scrollIntoView?.({ block: "nearest" }); }, [turns, streaming, pending]);

  const send = useCallback(async (message: Pending) => {
    if (!thread) return;
    const controller = new AbortController();
    abort.current = controller;
    setBusy(true); setError(null); setStreaming(""); setPending(message);
    try {
      for await (const event of sendMessage(thread.id, { text: message.text, idempotency_key: message.key, key: latestKey.current }, controller.signal)) {
        if (event.event === "delta") setStreaming((text) => text + event.text);
        else if (event.event === "error") setError(event.error.error.kind);
        else {
          const fresh = await getThread(thread.id, controller.signal).catch(() => null);
          setTurns(fresh ? fresh.turns ?? [] : [...turns, { id: `u-${message.key}`, role: "user", text: message.text, created_at: event.turn.created_at }, event.turn]);
          setPending(null);
        }
      }
    } catch (cause) {
      if (!controller.signal.aborted) setError(cause instanceof AgentError ? cause.kind : "agent_unavailable");
    } finally {
      if (!controller.signal.aborted) { setBusy(false); setStreaming(""); }
    }
  }, [thread, turns]);

  function submit() {
    const text = draft.trim();
    if (!text || busy || !thread) return;
    setDraft("");
    void send({ key: crypto.randomUUID(), text });
  }

  const ready = status === "available" && thread !== null;
  const note = status === "checking" ? "Verificando o agente…" : status === "unavailable" ? "IA indisponível" : !thread && !error ? "Abrindo conversa…" : "";
  return <section className="tools-card agent-chat" aria-labelledby={`agent-chat-${question.id}`}>
    <h2 id={`agent-chat-${question.id}`}>Tutor de IA</h2>
    <div className="chat-log" role="log" aria-live="polite" aria-label="Conversa com o tutor">
      {turns.map((turn) => <p key={turn.id} className={`chat-msg ${turn.role}`}>{turn.text}</p>)}
      {pending && <p className="chat-msg user">{pending.text}</p>}
      {busy && <p className="chat-msg assistant" aria-busy="true">{streaming || "…"}</p>}
      <div ref={end} />
    </div>
    {error && <div role="alert" className="chat-error">
      <span>{errorText(error)}</span>
      {pending && !busy && <button type="button" className="text-link" onClick={() => void send(pending)}>Tentar de novo</button>}
    </div>}
    {note && <p className="tool-status" role="status">{note}</p>}
    <form className="chat-form" onSubmit={(event) => { event.preventDefault(); submit(); }}>
      <textarea aria-label="Mensagem para o tutor" rows={2} maxLength={4000} value={draft} disabled={!ready || busy}
        placeholder="Debata esta questão…" onChange={(event) => setDraft(event.target.value)}
        onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); submit(); } }} />
      <button type="submit" className="button primary" disabled={!ready || busy || !draft.trim()}>Enviar</button>
    </form>
  </section>;
}
