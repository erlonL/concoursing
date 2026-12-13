import { afterEach, describe, expect, it, vi } from "vitest";
import { checkAgentHealth, type AgentHealth } from "./agent-client";

afterEach(() => vi.unstubAllGlobals());

// Typed from the generated contract: a change to the agent's /health shape fails typecheck.
const HEALTH_OK: AgentHealth = { status: "ok", claude_cli: { found: true } };

function stubFetch(impl: () => Promise<unknown>) {
  const fn = vi.fn<(url: string) => Promise<unknown>>(impl);
  vi.stubGlobal("fetch", fn);
  return fn;
}

describe("checkAgentHealth", () => {
  it("is false without a request when no URL is configured", async () => {
    const fetchFn = stubFetch(async () => { throw new Error("should not be called"); });
    expect(await checkAgentHealth("")).toBe(false);
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it("is true for status ok", async () => {
    const fetchFn = stubFetch(async () => ({ ok: true, json: async () => HEALTH_OK }));
    expect(await checkAgentHealth("http://127.0.0.1:8000")).toBe(true);
    expect(fetchFn.mock.calls[0][0]).toBe("http://127.0.0.1:8000/health");
  });

  it("is false for an unexpected body", async () => {
    stubFetch(async () => ({ ok: true, json: async () => ({ status: "starting" }) }));
    expect(await checkAgentHealth("http://127.0.0.1:8000")).toBe(false);
  });

  it("is false for a non-ok response", async () => {
    stubFetch(async () => ({ ok: false, json: async () => ({ status: "ok" }) }));
    expect(await checkAgentHealth("http://127.0.0.1:8000")).toBe(false);
  });

  it("is false on network error or bad JSON", async () => {
    stubFetch(async () => { throw new TypeError("Failed to fetch"); });
    expect(await checkAgentHealth("http://127.0.0.1:8000")).toBe(false);
    stubFetch(async () => ({ ok: true, json: async () => { throw new SyntaxError(); } }));
    expect(await checkAgentHealth("http://127.0.0.1:8000")).toBe(false);
  });
});
