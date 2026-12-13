"use client";

import { useEffect, useState } from "react";
import type { components } from "./agent-contract.gen";

// Types come from agent/contract/openapi.json (regenerate with `npm run gen:contract`).
export type AgentHealth = components["schemas"]["Health"];
export type ErrorKind = components["schemas"]["ErrorKind"];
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
