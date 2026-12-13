"use client";

import { useEffect, useState } from "react";

// Inlined at build time (must be a literal property access). Unset on the
// GitHub Pages build, so the AI features (and their UI) stay off there.
const AGENT_URL = (process.env.NEXT_PUBLIC_AGENT_URL ?? "").trim().replace(/\/+$/, "");

/** False on public builds: the agent UI should not render at all. */
export const AGENT_ENABLED = AGENT_URL !== "";

export type AgentStatus = "checking" | "available" | "unavailable";

const HEALTH_TIMEOUT_MS = 1500;

/** True only when the local agent answers `/health` with `status: "ok"`. Never throws. */
export async function checkAgentHealth(baseUrl: string = AGENT_URL, signal?: AbortSignal): Promise<boolean> {
  if (!baseUrl) return false;
  try {
    const timeout = AbortSignal.timeout(HEALTH_TIMEOUT_MS);
    const response = await fetch(`${baseUrl}/health`, { signal: signal ? AbortSignal.any([signal, timeout]) : timeout });
    if (!response.ok) return false;
    const data = await response.json();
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
