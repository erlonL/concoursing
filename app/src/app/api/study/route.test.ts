import { beforeAll, describe, expect, it } from "vitest";

let routes: typeof import("./[...operation]/route");
beforeAll(async () => {
  process.env.STUDY_DB_PATH = `/tmp/fgv-study-route-${crypto.randomUUID()}.db`;
  routes = await import("./[...operation]/route");
});

function context(...operation: string[]) {
  return { params: Promise.resolve({ operation }) };
}
function request(path: string, data: object, origin = "http://127.0.0.1:3001") {
  return new Request(`http://127.0.0.1:3001/api/study/${path}`, {
    method: "POST", headers: { "Content-Type": "application/json", Origin: origin }, body: JSON.stringify(data),
  });
}

describe("study route boundary", () => {
  it("keeps timed keys and grades server-side until result", async () => {
    const created = await routes.POST(request("sessions", { mode: "timed", category: "portugues", ordering: "sequential" }), context("sessions"));
    expect(created.status).toBe(200);
    const { session } = await created.json();
    const read = await routes.GET(new Request(`http://127.0.0.1:3001/api/study/sessions/${session.id}`), context("sessions", session.id));
    const state = await read.json();
    expect(state.question.number).toBeUndefined();
    expect(state.question.page).toBeUndefined();
    expect(state.question.key).toBeUndefined();
    const answered = await routes.POST(request(`sessions/${session.id}/answer`, { questionId: state.question.id, choice: "B", actionId: crypto.randomUUID() }), context("sessions", session.id, "answer"));
    const afterAnswer = await answered.json();
    expect(afterAnswer.response.choice).toBe("B");
    expect(afterAnswer.response.result).toBeUndefined();
    expect(afterAnswer.question.key).toBeUndefined();
  });

  it("accepts the incoming host when Next uses its loopback bind address", async () => {
    const incoming = request("sessions", { mode: "review", category: "portugues", ordering: "sequential" }, "http://localhost:3001");
    incoming.headers.set("host", "localhost:3001");
    const created = await routes.POST(incoming, context("sessions"));
    expect(created.status).toBe(200);
  });

  it.each(["http://evil.example", "http://localhost:3002", "https://localhost:3001", "null", "http://127.0.0.1:3001"])("rejects a different browser origin %s even with forwarded headers", async (origin) => {
    const incoming = request("sessions", { mode: "review", category: "all", ordering: "sequential" }, origin);
    incoming.headers.set("host", "localhost:3001");
    incoming.headers.set("x-forwarded-host", "evil.example");
    const rejected = await routes.POST(incoming, context("sessions"));
    expect(rejected.status).toBe(403);
  });

  it("rejects cross-origin writes", async () => {
    const rejected = await routes.POST(request("sessions", { mode: "review", category: "all", ordering: "sequential" }, "http://evil.example"), context("sessions"));
    expect(rejected.status).toBe(403);
  });
  it.each([0, -1, 21, 1.5])("rejects invalid category counts: %s", async (count) => {
    const response = await routes.POST(request("sessions", { mode: "review", category: "portugues", ordering: "shuffled", count }), context("sessions"));
    expect(response.status).toBe(400);
  });

  it("requires a session for notes and keeps a second session blank", async () => {
    const input = { mode: "review", category: "portugues", ordering: "sequential", count: 2 };
    const first = await (await routes.POST(request("sessions", input), context("sessions"))).json();
    const second = await (await routes.POST(request("sessions", input), context("sessions"))).json();
    // Use a full-paper session so the chosen question is guaranteed to belong.
    const full = await (await routes.POST(request("sessions", { ...input, count: 20 }), context("sessions"))).json();
    const questionId = full.session.order[0];
    const path = `sessions/${full.session.id}/notes/${questionId}`;
    const incoming = request(path, { body: "Somente nesta sessão" });
    const saved = await routes.PUT(incoming, context("sessions", full.session.id, "notes", questionId));
    expect(saved.status).toBe(200);
    const read = await routes.GET(request(path, {}), context("sessions", full.session.id, "notes", questionId));
    expect((await read.json()).body).toBe("Somente nesta sessão");
    const other = await routes.GET(request("", {}), context("sessions", first.session.id, "notes", first.session.order[0]));
    expect((await other.json()).body).toBe("");
    expect(second.session.order).toHaveLength(2);
    const legacy = await routes.GET(request("", {}), context("notes", questionId));
    expect(legacy.status).toBe(404);
  });

  it("only reveals modal review for a completed session and preserves displayed choices", async () => {
    const created = await routes.POST(request("sessions", { mode: "timed", category: "portugues", ordering: "sequential" }), context("sessions"));
    const { session } = await created.json();
    const id = session.order[0];
    const reviewContext = context("sessions", session.id, "review", id);
    const blocked = await routes.GET(request("", {}), reviewContext);
    expect(blocked.status).toBe(409);
    await routes.POST(request("", { questionId: id, choice: "A", actionId: crypto.randomUUID() }), context("sessions", session.id, "answer"));
    await routes.POST(request("", {}), context("sessions", session.id, "finish"));
    const reviewed = await routes.GET(request("", {}), reviewContext);
    expect(reviewed.status).toBe(200);
    const data = await reviewed.json();
    expect(data.choice).toBe("A");
    expect(data.question.key).toMatch(/^[A-E]$/);
    const invalid = await routes.GET(request("", {}), context("sessions", session.id, "review", "unknown"));
    expect(invalid.status).toBe(404);
  });

  it.each([0, -1, 3601, 1.5])("rejects invalid time budgets: %s", async (secondsPerQuestion) => {
    const response = await routes.POST(request("sessions", { mode: "timed", category: "portugues", ordering: "sequential", secondsPerQuestion }), context("sessions"));
    expect(response.status).toBe(400);
  });

  it("stores reported duration, allows finishing from history, and protects session deletion by origin", async () => {
    const { session } = await (await routes.POST(request("sessions", { mode: "timed", category: "portugues", ordering: "sequential", count: 2, secondsPerQuestion: 240 }), context("sessions"))).json();
    expect(session.remainingSeconds).toBe(240);
    const timer = await routes.POST(request("", { questionId: session.order[0], elapsedMilliseconds: 10000 }), context("sessions", session.id, "timer"));
    expect((await timer.json()).session.remainingSeconds).toBe(230);
    await routes.POST(request("", { questionId: session.order[0], choice: "A", actionId: crypto.randomUUID(), elapsedMilliseconds: 13500 }), context("sessions", session.id, "answer"));
    await routes.POST(request("", {}), context("sessions", session.id, "finish"));
    const reviewed = await routes.GET(request("", {}), context("sessions", session.id, "review", session.order[0]));
    expect((await reviewed.json()).elapsedMs).toBe(13500);
    const rejected = await routes.DELETE(request("", {}, "http://evil.example"), context("sessions", session.id));
    expect(rejected.status).toBe(403);
    const removed = await routes.DELETE(request("", {}), context("sessions", session.id));
    expect(removed.status).toBe(200);
    const absent = await routes.GET(request("", {}), context("sessions", session.id));
    expect(absent.status).toBe(404);
  });

});
