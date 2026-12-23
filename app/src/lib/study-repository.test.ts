import { afterEach, describe, expect, it, vi } from "vitest";
import { getQuestion, questions } from "./exam";
import * as study from "./study-repository";

afterEach(() => { vi.useRealTimers(); study.resetStudyData(); });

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
  it("keeps ruled-out options per session and question, in the letters the learner sees", () => {
    const first = study.startSession("review", "portugues", "sequential");
    const second = study.startSession("review", "portugues", "sequential");
    const id = first.order[0];
    expect(study.saveEliminated(first.id, id, ["C", "A", "C"])).toEqual(["A", "C"]);
    expect(study.sessionView(first.id).eliminated).toEqual(["A", "C"]);
    expect(study.sessionView(second.id).eliminated).toEqual([]);
    expect(study.saveEliminated(first.id, id, [])).toEqual([]);
    expect(study.sessionView(first.id).eliminated).toEqual([]);
    expect(() => study.saveEliminated(first.id, first.order[1], ["B"])).toThrow("fora da questão ativa");
    expect(() => study.saveEliminated(first.id, id, ["Z" as never])).toThrow("Alternativa inválida");
    study.saveEliminated(first.id, id, ["B"]);
    study.deleteSession(first.id);
    expect(study.sessionView(second.id).eliminated).toEqual([]);
  });
  it("returns the ruled-out options with the question review once the session is finished", () => {
    const session = study.startSession("review", "portugues", "sequential");
    const id = session.order[0];
    study.saveEliminated(session.id, id, ["D", "B"]);
    study.finishSession(session.id);
    expect(study.reviewQuestion(session.id, id).eliminated).toEqual(["B", "D"]);
    expect(study.reviewQuestion(session.id, session.order[1]).eliminated).toEqual([]);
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

  it("records review time and time on an unanswered current item without inventing time for unvisited items", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-05T10:00:00Z"));
    const session = study.startSession("review", "portugues", "sequential", 3);
    study.saveQuestionTime(session.id, session.order[0], 12000);
    study.answerQuestion(session.id, session.order[0], "A", crypto.randomUUID(), 15300);
    study.advanceSession(session.id);
    vi.setSystemTime(new Date("2026-12-05T10:10:00Z"));
    study.finishSession(session.id, { questionId: session.order[1], elapsedMilliseconds: 2800 });
    const result = study.resultView(session.id);
    expect(result.responses.map((response) => response.elapsedMs)).toEqual([15300, 2800, 0]);
    expect(result.timing).toMatchObject({ recordedTimeMs: 18100, complete: true });
    expect(study.resultView(session.id).timing.durationMs).toBe(600000);
  });

  it("deletes the selected session, its responses and notes, while retaining saved questions and other sessions", () => {
    const session = study.startSession("review", "portugues", "sequential");
    const retained = study.startSession("review", "portugues", "sequential");
    const id = session.order[0];
    study.saveNote(session.id, id, "Excluir junto da sessão");
    study.setSaved(id, true);
    study.answerQuestion(session.id, id, "A", crypto.randomUUID(), 1000);
    study.deleteSession(session.id);
    expect(study.notes().filter((note) => note.sessionId === session.id)).toHaveLength(0);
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
  describe("priority", () => {
    /** Answers the active question of `session` right or wrong, then moves on. */
    function answer(session: study.Session, id: string, correct: boolean) {
      const key = study.displayLetter(session, id, getQuestion(id)!.key)!;
      const wrong = key === "A" ? "B" : "A";
      study.answerQuestion(session.id, id, correct ? key : wrong, crypto.randomUUID());
      study.advanceSession(session.id);
    }

    it("never offers a question already answered when prioritising unseen ones", () => {
      const first = study.startSession("review", "portugues", "sequential", 5);
      first.order.forEach((id) => answer(first, id, true));
      expect(study.priorityCounts().portugues).toEqual({ random: 20, unseen: 15, missed: 0 });
      const next = study.startSession("review", "portugues", "shuffled", undefined, 120, "unseen");
      expect(next.order).toHaveLength(15);
      expect(next.order.filter((id) => first.order.includes(id))).toEqual([]);
    });

    it("keeps timed-out and skipped questions unseen", () => {
      const session = study.startSession("timed", "legislacao-etica", "sequential", 3);
      answer(session, session.order[0], false);
      study.answerQuestion(session.id, session.order[1], null, crypto.randomUUID());
      study.finishSession(session.id);
      const unseen = study.startSession("review", "legislacao-etica", "sequential", undefined, 120, "unseen");
      expect(unseen.order).not.toContain(session.order[0]);
      expect(unseen.order).toEqual(expect.arrayContaining(session.order.slice(1)));
      expect(unseen.order).toHaveLength(8);
    });

    it("offers only questions whose latest answer was wrong, until they are answered correctly", () => {
      const first = study.startSession("review", "portugues", "sequential", 4);
      const [a, b, c, d] = first.order;
      answer(first, a, false); answer(first, b, true); answer(first, c, false); answer(first, d, true);
      expect(study.startSession("review", "portugues", "sequential", undefined, 120, "missed").order.sort()).toEqual([a, c].sort());
      const retry = study.startSession("review", "portugues", "sequential", 2, 120, "missed");
      answer(retry, retry.order[0], true);
      study.finishSession(retry.id);
      expect(study.priorityCounts().portugues.missed).toBe(1);
      expect(study.startSession("review", "portugues", "sequential", undefined, 120, "missed").order).toEqual([retry.order[1]]);
    });

    it("keeps random sampling over the whole category and leaves other categories alone", () => {
      const session = study.startSession("review", "especificos", "sequential", 3);
      session.order.forEach((id) => answer(session, id, true));
      expect(study.startSession("review", "especificos", "sequential", undefined, 120, "random").order).toHaveLength(40);
      expect(study.priorityCounts().all.unseen).toBe(66);
      expect(study.priorityCounts().portugues.unseen).toBe(20);
    });

    it("rejects an empty pool, a count above the pool and an unknown priority", () => {
      expect(() => study.startSession("review", "all", "sequential", undefined, 120, "missed")).toThrow("não tem questões erradas");
      const session = study.startSession("review", "legislacao-etica", "sequential");
      session.order.forEach((id) => answer(session, id, true));
      expect(() => study.startSession("review", "legislacao-etica", "sequential", undefined, 120, "unseen")).toThrow("já respondeu todas");
      expect(() => study.startSession("review", "all", "sequential", 61, 120, "unseen")).toThrow("Quantidade");
      expect(() => study.startSession("review", "all", "sequential", 60, 120, "unseen")).not.toThrow();
      expect(() => study.startSession("review", "all", "sequential", 1, 120, "other" as never)).toThrow("Prioridade inválida");
    });
  });
});
