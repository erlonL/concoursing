import { beforeAll, describe, expect, it } from "vitest";
import { getQuestion, questions } from "../exam";

let study: typeof import("./study-repository");
beforeAll(async () => {
  process.env.STUDY_DB_PATH = `/tmp/fgv-study-${crypto.randomUUID()}.db`;
  study = await import("./study-repository");
});

describe("study persistence", () => {
  it("pins a response and treats action retries as one write", () => {
    const session = study.startSession("review", "portugues", "sequential");
    const question = getQuestion(session.order[0])!;
    const actionId = crypto.randomUUID();
    const first = study.answerQuestion(session.id, question.id, study.displayLetter(session, question.id, question.key), actionId);
    const retry = study.answerQuestion(session.id, question.id, study.displayLetter(session, question.id, question.key), actionId);
    expect(retry.id).toBe(first.id);
    expect(study.getSessionResponses(session.id)).toHaveLength(1);
    expect(() => study.answerQuestion(session.id, question.id, study.displayLetter(session, question.id, question.key) === "A" ? "B" : "A", crypto.randomUUID())).toThrow("Resposta já registrada");
    expect(study.advanceSession(session.id).position).toBe(1);
    expect(study.sessionView(session.id).question?.id).toBe(questions[1].id);
  });

  it("restores saved timer state and records unanswered questions on finish", () => {
    const session = study.startSession("timed", "legislacao-etica", "sequential");
    const current = session.order[0];
    expect(study.saveRemaining(session.id, current, 83).remainingSeconds).toBe(83);
    expect(study.saveRemaining(session.id, current, 99).remainingSeconds).toBe(83);
    study.answerQuestion(session.id, current, null, crypto.randomUUID());
    expect(study.advanceSession(session.id).remainingSeconds).toBe(120);
    study.finishSession(session.id);
    const result = study.resultView(session.id);
    expect(result.totals).toMatchObject({ visible: 9, scorable: 9, answeredScorable: 0, unansweredScorable: 9 });
    expect(result.responses).toHaveLength(9);
    expect(result.responses.find((r) => r.questionId === questions[29].id)?.result).toBeUndefined();
  });
  it("keeps notes scoped to a session and rejects writes outside its active question", () => {
    const first = study.startSession("review", "portugues", "sequential");
    const second = study.startSession("review", "portugues", "sequential");
    const id = first.order[0];
    study.saveNote(first.id, id, "Raciocínio inicial");
    expect(study.getNote(second.id, id)).toBe("");
    study.saveNote(second.id, id, "Outro raciocínio");
    expect(study.getNote(first.id, id)).toBe("Raciocínio inicial");
    expect(study.getNote(second.id, id)).toBe("Outro raciocínio");
    expect(() => study.saveNote(first.id, first.order[1], "Fora da posição")).toThrow("fora da questão ativa");
    expect(() => study.getNote(first.id, questions[40].id)).toThrow("fora da sessão");
    study.finishSession(first.id);
    expect(study.getNote(first.id, id)).toBe("Raciocínio inicial");
    expect(() => study.saveNote(first.id, id, "Alteração posterior")).toThrow("fora da questão ativa");
    expect(study.notes().find((note) => note.sessionId === first.id)?.body).toBe("Raciocínio inicial");
  });

  it("samples the requested count without repeats within the selected area", () => {
    const samples = new Set<string>();
    for (let i = 0; i < 10; i++) {
      const session = study.startSession("review", "portugues", "sequential", 4);
      expect(session.order).toHaveLength(4);
      expect(new Set(session.order).size).toBe(4);
      const items = session.order.map((id) => getQuestion(id)!);
      expect(items.every((question) => question.category === "portugues")).toBe(true);
      expect(items.map((question) => question.number)).toEqual(items.map((question) => question.number).sort((a, b) => a - b));
      samples.add(session.order.join(","));
    }
    expect(samples.size).toBeGreaterThan(1);
    for (const count of [0, -1, 21, 1.5, NaN]) expect(() => study.startSession("review", "portugues", "shuffled", count)).toThrow("Quantidade");
  });

  it("persists option permutations and grades content independently of its displayed letter", () => {
    const permutations = new Set<string>();
    for (const choice of ["A", "B", "C", "D", "E"] as const) {
      const session = study.startSession("review", "portugues", "sequential");
      const question = getQuestion(session.order[0])!;
      const presented = study.questionForSession(session, question.id);
      expect([...session.optionOrders[question.id]].sort()).toEqual(["A", "B", "C", "D", "E"]);
      expect(study.getSession(session.id).optionOrders).toEqual(session.optionOrders);
      for (const [index, original] of session.optionOrders[question.id].entries()) {
        const displayed = (["A", "B", "C", "D", "E"] as const)[index];
        expect(presented.options[displayed]).toBe(question.options[original]);
        expect(presented.marks[displayed]).toEqual(question.marks[original]);
      }
      permutations.add(JSON.stringify(session.optionOrders[question.id]));
      const action = crypto.randomUUID();
      const response = study.answerQuestion(session.id, question.id, choice, action);
      expect(response.result).toBe(choice === presented.key ? "correct" : "incorrect");
      expect(study.answerQuestion(session.id, question.id, choice, action).id).toBe(response.id);
      expect(study.sessionView(session.id).response?.choice).toBe(choice);
      expect(study.sessionView(session.id).question?.key).toBe(presented.key);
      expect(study.sessionView(session.id).question?.options).toEqual(presented.options);
    }
    expect(permutations.size).toBeGreaterThan(1);
  });

  it("removes the retired question from new sessions and rejects excessive counts", () => {
    const all = study.startSession("review", "all", "sequential");
    expect(all.order).toHaveLength(69);
    expect(all.order).not.toContain(questions[29].id);
    expect(study.startSession("timed", "legislacao-etica", "shuffled").order).toHaveLength(9);
    expect(() => study.startSession("review", "legislacao-etica", "shuffled", 10)).toThrow("Quantidade");
    expect(() => study.startSession("review", "all", "shuffled", 70)).toThrow("Quantidade");
  });

  it("skips a retired item in an older active session and hides it in historical results without deleting records", async () => {
    const { getNativeDb } = await import("./client");
    const sqlite = getNativeDb();
    const session = study.startSession("timed", "all", "sequential");
    const order = [questions[28].id, questions[29].id, questions[30].id];
    sqlite.prepare("UPDATE quiz_session SET question_order = ?, position = 1, remaining_seconds = 3 WHERE id = ?").run(JSON.stringify(order), session.id);
    const resumed = study.sessionView(session.id);
    expect(resumed.session.order).toEqual([order[0], order[2]]);
    expect(resumed.session.position).toBe(1);
    expect(resumed.session.remainingSeconds).toBe(120);
    expect(resumed.question?.id).toBe(order[2]);
    sqlite.prepare("INSERT INTO response (id,session_id,question_id,action_id,choice,key_revision,key_status,key_letter,result,answered_at) VALUES (?,?,?,?,?,?,?,?,?,?)").run(crypto.randomUUID(), session.id, order[1], crypto.randomUUID(), "A", session.revision, "annulled", null, "annulled", new Date().toISOString());
    sqlite.prepare("UPDATE quiz_session SET question_order = ?, position = 3, state = 'completed' WHERE id = ?").run(JSON.stringify(order), session.id);
    const historical = study.resultView(session.id);
    expect(historical.session.order).toEqual([order[0], order[2]]);
    expect(historical.responses).toHaveLength(0);
    expect(historical.totals.visible).toBe(2);
    expect(study.getSessionResponses(session.id)).toHaveLength(1);
    expect(() => study.reviewQuestion(session.id, order[1])).toThrow("fora da sessão");
  });

  it("uses a configurable budget above 120 seconds and freezes recorded answer times", () => {
    const session = study.startSession("timed", "portugues", "sequential", 2, 300);
    const current = session.order[0];
    expect(session.remainingSeconds).toBe(300);
    expect(study.saveQuestionTime(session.id, current, 45000).remainingSeconds).toBe(255);
    expect(study.saveQuestionTime(session.id, current, 12000).questionElapsedMs).toBe(45000);
    const actionId = crypto.randomUUID();
    const answer = study.answerQuestion(session.id, current, "A", actionId, 47000);
    expect(answer.elapsedMs).toBe(47000);
    expect(study.answerQuestion(session.id, current, "A", actionId, 99000).elapsedMs).toBe(47000);
    study.saveQuestionTime(session.id, current, 98000);
    expect(study.getSessionResponses(session.id)[0].elapsedMs).toBe(47000);
    const next = study.advanceSession(session.id);
    expect(next.remainingSeconds).toBe(300);
    expect(next.questionElapsedMs).toBe(0);
    expect(() => study.saveQuestionTime(session.id, current, 100000)).toThrow("fora da questão ativa");
    expect(study.answerQuestion(session.id, next.order[1], null, crypto.randomUUID(), 999000).elapsedMs).toBe(300000);
    study.finishSession(session.id);
    expect(study.resultView(session.id).timing).toMatchObject({ recordedTimeMs: 347000, complete: true });
  });

  it("records review time and time on an unanswered current item without inventing time for unvisited items", async () => {
    const session = study.startSession("review", "portugues", "sequential", 3);
    study.saveQuestionTime(session.id, session.order[0], 12000);
    study.answerQuestion(session.id, session.order[0], "A", crypto.randomUUID(), 15300);
    study.advanceSession(session.id);
    study.finishSession(session.id, { questionId: session.order[1], elapsedMilliseconds: 2800 });
    const result = study.resultView(session.id);
    expect(result.responses.map((response) => response.elapsedMs)).toEqual([15300, 2800, 0]);
    expect(result.timing).toMatchObject({ recordedTimeMs: 18100, complete: true });
    const { getNativeDb } = await import("./client");
    getNativeDb().prepare("UPDATE quiz_session SET created_at = ?, completed_at = ? WHERE id = ?").run("2026-12-05T10:00:00Z", "2026-12-05T10:10:00Z", session.id);
    expect(study.resultView(session.id).timing.durationMs).toBe(600000);
  });

  it("deletes the selected session, its responses and notes, while retaining saved questions and other sessions", async () => {
    const session = study.startSession("review", "portugues", "sequential");
    const retained = study.startSession("review", "portugues", "sequential");
    const id = session.order[0];
    study.saveNote(session.id, id, "Excluir junto da sessão");
    study.setSaved(id, true);
    study.answerQuestion(session.id, id, "A", crypto.randomUUID(), 1000);
    study.deleteSession(session.id);
    const { getNativeDb } = await import("./client");
    expect(getNativeDb().prepare("SELECT * FROM response WHERE session_id = ?").all(session.id)).toHaveLength(0);
    expect(getNativeDb().prepare("SELECT * FROM session_note WHERE session_id = ?").all(session.id)).toHaveLength(0);
    expect(() => study.getSession(session.id)).toThrow("não encontrada");
    expect(study.getSession(retained.id).id).toBe(retained.id);
    expect(study.isSaved(id)).toBe(true);
    study.setSaved(id, false);
  });

  it("rejects invalid limits and elapsed-time payloads", () => {
    for (const limit of [0, -1, 3601, 1.5]) expect(() => study.startSession("timed", "all", "shuffled", 2, limit)).toThrow("Tempo por questão inválido");
    const session = study.startSession("review", "portugues", "sequential");
    for (const elapsed of [-1, 1.5, NaN, Infinity]) expect(() => study.saveQuestionTime(session.id, session.order[0], elapsed)).toThrow("Tempo decorrido inválido");
  });

});
