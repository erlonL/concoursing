"use client";

import { useEffect, useState } from "react";
import type { components } from "./agent-contract.gen";

// Types come from agent/contract/openapi.json (regenerate with `npm run gen:contract`).
export type AgentHealth = components["schemas"]["Health"];
export type ErrorKind = components["schemas"]["ErrorKind"];
export type Thread = components["schemas"]["Thread"];
export type Turn = components["schemas"]["Turn"];
export type ThreadCreate = components["schemas"]["ThreadCreate"];
export type KeyContext = components["schemas"]["KeyContext"];
export type MessageCreate = components["schemas"]["MessageCreate"];
export type StreamEvent = components["schemas"]["StreamEvent"];
/** `agent_unavailable` is produced by this client only; the service never sends it. */
export type ClientErrorKind = ErrorKind | "agent_unavailable";

// Inlined at build time (must be a literal property access). Unset on the
// GitHub Pages build, so the AI features (and their UI) stay off there.
const AGENT_URL = (process.env.NEXT_PUBLIC_AGENT_URL ?? "").trim().replace(/\/+$/, "");

/** False on public builds: the agent UI should not render at all. */
export const AGENT_ENABLED = AGENT_URL !== "";

export type AgentStatus = "checking" | "available" | "unavailable";

// Soft rule: mirrors Policy.health_timeout_s in agent/src/agent_service/domain/policy.py.
const HEALTH_TIMEOUT_MS = 1500;

/** True only when the local agent answers `/health` with `status: "ok"`. Never throws. */
export async function checkAgentHealth(baseUrl: string = AGENT_URL, signal?: AbortSignal): Promise<boolean> {
  if (!baseUrl) return false;
  try {
    const timeout = AbortSignal.timeout(HEALTH_TIMEOUT_MS);
    const response = await fetch(`${baseUrl}/health`, { signal: signal ? AbortSignal.any([signal, timeout]) : timeout });
    if (!response.ok) return false;
    const data: Partial<AgentHealth> | null = await response.json();
    return data?.status === "ok";
  } catch {
    return false;
  }
}

export function useAgentStatus(): AgentStatus {
  const [status, setStatus] = useState<AgentStatus>(AGENT_URL ? "checking" : "unavailable");
  useEffect(() => {
    if (!AGENT_URL) return;
    const controller = new AbortController();
    checkAgentHealth(AGENT_URL, controller.signal).then((ok) => {
      if (!controller.signal.aborted) setStatus(ok ? "available" : "unavailable");
    });
    return () => controller.abort();
  }, []);
  return status;
}

/** A failure talking to the agent, with the contract's stable `kind`. */
export class AgentError extends Error {
  constructor(readonly kind: ClientErrorKind, message: string = kind) {
    super(message);
  }
}

/** Splits a text stream into server-sent events. Each event is `event:` + `data:` + blank line. */
export async function* parseSse(chunks: AsyncIterable<string>): AsyncGenerator<StreamEvent> {
  let buffer = "";
  for await (const chunk of chunks) {
    buffer += chunk.replace(/\r\n/g, "\n");
    let end: number;
    while ((end = buffer.indexOf("\n\n")) !== -1) {
      const block = buffer.slice(0, end);
      buffer = buffer.slice(end + 2);
      const data = block.split("\n").filter((line) => line.startsWith("data:")).map((line) => line.slice(5).trimStart()).join("\n");
      if (!data) continue;
      yield JSON.parse(data) as StreamEvent;
    }
  }
}

async function* decode(body: ReadableStream<Uint8Array>): AsyncGenerator<string> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      yield decoder.decode(value, { stream: true });
    }
    yield decoder.decode();
  } finally {
    reader.releaseLock();
  }
}

async function request(path: string, init: RequestInit & { signal?: AbortSignal }, baseUrl: string): Promise<Response> {
  if (!baseUrl) throw new AgentError("agent_unavailable");
  let response: Response;
  try {
    response = await fetch(`${baseUrl}${path}`, init);
  } catch (cause) {
    if (init.signal?.aborted) throw cause;
    throw new AgentError("agent_unavailable");
  }
  if (response.ok) return response;
  const envelope: Partial<components["schemas"]["ErrorEnvelope"]> | null = await response.json().catch(() => null);
  throw new AgentError(envelope?.error?.kind ?? "internal", envelope?.error?.message);
}

const JSON_HEADERS = { "Content-Type": "application/json" };

/** Finds or creates the thread for (revision, question). The question is frozen on first creation. */
export async function openThread(question: ThreadCreate, signal?: AbortSignal, baseUrl: string = AGENT_URL): Promise<Thread> {
  const response = await request("/v1/threads", { method: "POST", headers: JSON_HEADERS, body: JSON.stringify(question), signal }, baseUrl);
  return response.json();
}

export async function getThread(id: string, signal?: AbortSignal, baseUrl: string = AGENT_URL): Promise<Thread> {
  const response = await request(`/v1/threads/${encodeURIComponent(id)}`, { signal }, baseUrl);
  return response.json();
}

/**
 * Sends a message and yields the reply as it streams: `delta*` then one `done` or `error`.
 * Failures before streaming (busy thread, bad key, missing CLI) throw `AgentError`.
 * Resending the same `idempotency_key` never duplicates the user turn.
 */
export async function* sendMessage(threadId: string, message: MessageCreate, signal?: AbortSignal, baseUrl: string = AGENT_URL): AsyncGenerator<StreamEvent> {
  const response = await request(`/v1/threads/${encodeURIComponent(threadId)}/messages`, { method: "POST", headers: JSON_HEADERS, body: JSON.stringify(message), signal }, baseUrl);
  if (!response.body) throw new AgentError("agent_unavailable");
  let finished = false;
  try {
    for await (const event of parseSse(decode(response.body))) {
      yield event;
      if (event.event !== "delta") { finished = true; return; }
    }
  } catch (cause) {
    if (signal?.aborted) throw cause;
    throw new AgentError("agent_unavailable");
  }
  if (!finished) throw new AgentError("agent_unavailable");
}
