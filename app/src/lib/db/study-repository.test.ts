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
    const first = study.answerQuestion(session.id, question.id, question.key, actionId);
    const retry = study.answerQuestion(session.id, question.id, question.key, actionId);
    expect(retry.id).toBe(first.id);
    expect(study.getSessionResponses(session.id)).toHaveLength(1);
    expect(() => study.answerQuestion(session.id, question.id, question.key === "A" ? "B" : "A", crypto.randomUUID())).toThrow("Resposta já registrada");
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
    expect(result.totals).toMatchObject({ visible: 10, scorable: 9, answeredScorable: 0, unansweredScorable: 9 });
    expect(result.responses).toHaveLength(10);
    expect(result.responses.find((r) => r.questionId === questions[29].id)?.result).toBe("annulled");
  });
});
