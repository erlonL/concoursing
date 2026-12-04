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
    expect(state.question.number).toBe(1);
    expect(state.question.key).toBeUndefined();
    const answered = await routes.POST(request(`sessions/${session.id}/answer`, { questionId: state.question.id, choice: "B", actionId: crypto.randomUUID() }), context("sessions", session.id, "answer"));
    const afterAnswer = await answered.json();
    expect(afterAnswer.response.choice).toBe("B");
    expect(afterAnswer.response.result).toBeUndefined();
    expect(afterAnswer.question.key).toBeUndefined();
  });

  it("rejects cross-origin writes", async () => {
    const rejected = await routes.POST(request("sessions", { mode: "review", category: "all", ordering: "sequential" }, "http://evil.example"), context("sessions"));
    expect(rejected.status).toBe(403);
  });
});
