import { createServer, type IncomingMessage, type Server } from "node:http";
import { randomUUID } from "node:crypto";
import type { AgentHealth, MessageCreate, StreamEvent, Thread, Turn } from "../src/lib/agent-client";

const HEALTH_OK: AgentHealth = { status: "ok", claude_cli: { found: true } };
const ORIGINS = new Set(["http://127.0.0.1:3101", "http://localhost:3101"]);
const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** A stand-in for the local agent: same routes and SSE grammar, canned replies. */
export class FakeAgent {
  readonly received: MessageCreate[] = [];
  private threads = new Map<string, Thread>();
  private server: Server | undefined;

  /** Text of the reply, sent in two chunks with a pause between them. */
  reply = ["Olá", ", mundo"];
  /** A message containing this text is answered with a provider_failed error event. */
  failOn = "falhar";

  /** Forget every thread and message, so each test starts from a fresh agent. */
  reset(): void {
    this.received.length = 0;
    this.threads.clear();
    this.reply = ["Olá", ", mundo"];
    this.failOn = "falhar";
  }

  async start(port = 8000): Promise<void> {
    this.server = createServer((request, response) => void this.handle(request, response));
    await new Promise<void>((resolve, reject) => { this.server!.once("error", reject); this.server!.listen(port, "127.0.0.1", resolve); });
  }

  async stop(): Promise<void> {
    this.server?.closeAllConnections();
    await new Promise((resolve) => this.server?.close(resolve));
  }

  private async handle(request: IncomingMessage, response: import("node:http").ServerResponse) {
    const origin = request.headers.origin;
    if (origin && ORIGINS.has(origin)) {
      response.setHeader("access-control-allow-origin", origin);
      response.setHeader("access-control-allow-headers", "Content-Type, X-Request-ID");
      response.setHeader("access-control-allow-methods", "GET, POST, OPTIONS");
    }
    const url = new URL(request.url ?? "/", "http://127.0.0.1");
    if (request.method === "OPTIONS") return response.writeHead(204).end();
    const json = (status: number, body: unknown) => response.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(body));
    if (url.pathname === "/health") return json(200, HEALTH_OK);
    const body = request.method === "POST" ? JSON.parse(await text(request)) : null;
    if (request.method === "POST" && url.pathname === "/v1/threads") {
      const existing = [...this.threads.values()].find((t) => t.revision === body.revision && t.question_id === body.question_id);
      if (existing) return json(200, existing);
      const thread: Thread = { id: randomUUID(), revision: body.revision, question_id: body.question_id, context_hash: "h", created_at: new Date().toISOString(), turns: [] };
      this.threads.set(thread.id, thread);
      return json(201, thread);
    }
    const match = url.pathname.match(/^\/v1\/threads\/([^/]+)(\/messages)?$/);
    const thread = match && this.threads.get(match[1]);
    if (!match || !thread) return json(404, { error: { kind: "not_found", message: "nope", request_id: "fake" } });
    if (request.method === "GET" && !match[2]) return json(200, thread);
    if (request.method === "POST" && match[2]) return this.stream(thread, body as MessageCreate, response);
    return json(405, { error: { kind: "method_not_allowed", message: "no", request_id: "fake" } });
  }

  private async stream(thread: Thread, message: MessageCreate, response: import("node:http").ServerResponse) {
    this.received.push(message);
    response.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-store" });
    const send = (event: StreamEvent) => response.write(`event: ${event.event}\ndata: ${JSON.stringify(event)}\n\n`);
    const turns = thread.turns ?? [];
    const saved = turns.findIndex((t) => t.role === "user" && (t as Turn & { key?: string }).key === message.idempotency_key);
    if (saved !== -1 && turns[saved + 1]) { send({ event: "done", turn: turns[saved + 1] }); return response.end(); }
    if (message.text.includes(this.failOn)) {
      send({ event: "error", error: { error: { kind: "provider_failed", message: "falhou", request_id: "fake" } } });
      return response.end();
    }
    for (const chunk of this.reply) { send({ event: "delta", text: chunk }); await delay(400); }
    const now = new Date().toISOString();
    const user = { id: randomUUID(), role: "user", text: message.text, created_at: now, key: message.idempotency_key } as Turn;
    const assistant: Turn = { id: randomUUID(), role: "assistant", text: this.reply.join(""), created_at: now };
    turns.push(user, assistant);
    thread.turns = turns;
    send({ event: "done", turn: assistant });
    response.end();
  }
}

function text(request: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const parts: Buffer[] = [];
    request.on("data", (part: Buffer) => parts.push(part));
    request.on("end", () => resolve(Buffer.concat(parts).toString()));
    request.on("error", reject);
  });
}
