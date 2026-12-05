import { describe, expect, it } from "vitest";
import { getQuestion, questions } from "./exam";
import { grade, progress, sessionTotals, type ScoredResponse } from "./scoring";

describe("FGV scoring", () => {
  it("excludes retired questions from study totals and coverage", () => {
    const order = questions.map((q) => q.id);
    const responses: ScoredResponse[] = questions.map((q) => ({
      questionId: q.id,
      choice: q.key ?? "A",
      result: grade(q, q.key ?? "A"),
      answeredAt: new Date(2026, 11, 4, 0, 0, q.number).toISOString(),
    }));
    const totals = sessionTotals(order, responses);
    expect(totals).toMatchObject({ visible: 69, scorable: 69, answeredScorable: 69, correct: 69, incorrect: 0, annulledAnswered: 1, accuracy: 1 });
    expect(getQuestion(questions[29].id)?.key).toBeNull();
    expect(progress(responses).coverage).toBe(69);
    expect(progress(responses).visible).toBe(69);
    expect(progress(responses).byCategory["legislacao-etica"].visible).toBe(9);
  });

  it("separates unanswered from accuracy and first attempts from repeats", () => {
    const first = questions[0];
    const second = questions[1];
    const annulled = questions[29];
    const responses: ScoredResponse[] = [
      { questionId: first.id, choice: "A", result: grade(first, "A"), answeredAt: "2026-12-04T00:00:01Z" },
      { questionId: annulled.id, choice: "B", result: grade(annulled, "B"), answeredAt: "2026-12-04T00:00:02Z" },
      { questionId: first.id, choice: first.key, result: grade(first, first.key), answeredAt: "2026-12-04T00:00:03Z" },
    ];
    const totals = sessionTotals([first.id, second.id, annulled.id], responses.slice(0, 2));
    expect(totals).toMatchObject({ visible: 2, scorable: 2, answeredScorable: 1, unansweredScorable: 1, accuracy: 0 });
    const dashboard = progress(responses);
    expect(dashboard.coverage).toBe(1);
    expect(dashboard.first).toMatchObject({ answered: 1, correct: 0, accuracy: 0 });
    expect(dashboard.repeats).toMatchObject({ answered: 1, correct: 1, accuracy: 1 });
  });
});
