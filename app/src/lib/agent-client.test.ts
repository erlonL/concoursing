import { afterEach, describe, expect, it, vi } from "vitest";
import { checkAgentHealth, getThread, openThread, parseSse, sendMessage, type AgentHealth, type MessageCreate, type StreamEvent, type Thread, type Turn } from "./agent-client";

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

async function* chunks(...parts: string[]) { for (const part of parts) yield part; }
async function collect<T>(iterable: AsyncIterable<T>): Promise<T[]> { const items: T[] = []; for await (const item of iterable) items.push(item); return items; }
const sse = (event: StreamEvent) => `event: ${event.event}\ndata: ${JSON.stringify(event)}\n\n`;
const TURN: Turn = { id: "t1", role: "assistant", text: "Olá", created_at: "2026-01-01T00:00:00Z" };
const MESSAGE: MessageCreate = { text: "Explique.", idempotency_key: "k1", key: { key_status: "hidden", official_key: null, learner_answer: null } };

describe("parseSse", () => {
  it("parses events split across arbitrary chunk boundaries", async () => {
    const wire = sse({ event: "delta", text: "Ol" }) + sse({ event: "delta", text: "á" }) + sse({ event: "done", turn: TURN });
    const events = await collect(parseSse(chunks(wire.slice(0, 7), wire.slice(7, 60), wire.slice(60))));
    expect(events.map((e) => e.event)).toEqual(["delta", "delta", "done"]);
    expect(events[0]).toEqual({ event: "delta", text: "Ol" });
  });

  it("accepts CRLF line endings and ignores blocks without data", async () => {
    const wire = `: keep-alive\n\n${sse({ event: "delta", text: "x" })}`.replace(/\n/g, "\r\n");
    expect(await collect(parseSse(chunks(wire)))).toEqual([{ event: "delta", text: "x" }]);
  });

  it("does not emit an event that is still incomplete", async () => {
    expect(await collect(parseSse(chunks('event: delta\ndata: {"event":"delta"')))).toEqual([]);
  });
});

function body(...parts: string[]): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  return new ReadableStream({ start(controller) { for (const part of parts) controller.enqueue(encoder.encode(part)); controller.close(); } });
}

describe("sendMessage", () => {
  it("posts the message and yields events up to the terminal one", async () => {
    const fetchFn = stubFetch(async () => ({ ok: true, body: body(sse({ event: "delta", text: "Olá" }), sse({ event: "done", turn: TURN })) }));
    const events = await collect(sendMessage("th 1", MESSAGE, undefined, "http://127.0.0.1:8000"));
    expect(events.map((e) => e.event)).toEqual(["delta", "done"]);
    expect(fetchFn.mock.calls[0][0]).toBe("http://127.0.0.1:8000/v1/threads/th%201/messages");
  });

  it("turns a JSON error before streaming into an AgentError with its kind", async () => {
    stubFetch(async () => ({ ok: false, json: async () => ({ error: { kind: "thread_busy", message: "m", request_id: "r" } }) }));
    await expect(collect(sendMessage("t", MESSAGE, undefined, "http://x"))).rejects.toMatchObject({ kind: "thread_busy" });
  });

  it("is agent_unavailable on a network error", async () => {
    stubFetch(async () => { throw new TypeError("Failed to fetch"); });
    await expect(collect(sendMessage("t", MESSAGE, undefined, "http://x"))).rejects.toMatchObject({ kind: "agent_unavailable" });
  });

  it("is agent_unavailable when the stream ends without a terminal event", async () => {
    stubFetch(async () => ({ ok: true, body: body(sse({ event: "delta", text: "Ol" })) }));
    await expect(collect(sendMessage("t", MESSAGE, undefined, "http://x"))).rejects.toMatchObject({ kind: "agent_unavailable" });
  });

  it("passes an error event through for the UI to show", async () => {
    const error: StreamEvent = { event: "error", error: { error: { kind: "timeout", message: "m", request_id: "r" } } };
    stubFetch(async () => ({ ok: true, body: body(sse(error)) }));
    expect((await collect(sendMessage("t", MESSAGE, undefined, "http://x"))).at(-1)).toEqual(error);
  });
});

describe("openThread", () => {
  it("returns the thread and fails without a base URL", async () => {
    const thread: Thread = { id: "t", revision: "r", question_id: "q", context_hash: "h", created_at: "2026-01-01T00:00:00Z", turns: [] };
    stubFetch(async () => ({ ok: true, json: async () => thread }));
    expect(await openThread({ revision: "r", question_id: "q", stem: "?", alternatives: [{ label: "A", text: "a" }, { label: "B", text: "b" }] }, undefined, "http://x")).toEqual(thread);
    await expect(getThread("t", undefined, "")).rejects.toMatchObject({ kind: "agent_unavailable" });
  });
});
