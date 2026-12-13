"use client";

import { useAgentStatus } from "@/lib/agent-client";

export function AgentStatus() {
  const status = useAgentStatus();
  return <div className={`tools-card agent-status ${status}`} role="status" aria-live="polite">
    <h2>Tutor de IA</h2>
    {status !== "checking" && <p className="tool-status">{status === "available" ? "IA disponível" : "IA indisponível"}</p>}
  </div>;
}
