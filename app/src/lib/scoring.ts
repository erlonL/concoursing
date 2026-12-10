import { getQuestion, questionsFor, type Category, type ExamQuestion, type Letter } from "./exam";

export type Result = "correct" | "incorrect" | "annulled" | "unanswered";
export type ScoredResponse = {
  questionId: string;
  choice: Letter | null;
  result: Result;
  answeredAt: string;
};

export function grade(question: ExamQuestion, choice: Letter | null): Result {
  if (question.keyStatus === "annulled") return "annulled";
  if (choice === null) return "unanswered";
  return choice === question.key ? "correct" : "incorrect";
}

export type Totals = {
  visible: number;
  scorable: number;
  answeredScorable: number;
  correct: number;
  incorrect: number;
  unansweredScorable: number;
  annulledAnswered: number;
  accuracy: number | null;
};

export function sessionTotals(order: string[], responses: ScoredResponse[]): Totals {
  const responseById = new Map(responses.map((r) => [r.questionId, r]));
  let scorable = 0;
  let correct = 0;
  let incorrect = 0;
  let unansweredScorable = 0;
  let annulledAnswered = 0;
  for (const id of order) {
    const question = getQuestion(id);
    if (!question) throw new Error(`Unknown question in session: ${id}`);
    const response = responseById.get(id);
    if (question.keyStatus === "annulled") {
      if (response?.choice) annulledAnswered++;
      continue;
    }
    scorable++;
    if (!response?.choice) unansweredScorable++;
    else if (response.result === "correct") correct++;
    else incorrect++;
  }
  const answeredScorable = correct + incorrect;
  return {
    visible: scorable, scorable, answeredScorable, correct, incorrect,
    unansweredScorable, annulledAnswered,
    accuracy: answeredScorable ? correct / answeredScorable : null,
  };
}

export type Progress = {
  coverage: number;
  visible: number;
  scorable: number;
  first: { correct: number; answered: number; accuracy: number | null };
  repeats: { correct: number; answered: number; accuracy: number | null };
  byCategory: Record<Category, { covered: number; visible: number; correct: number; answered: number }>;
};

export function progress(responses: ScoredResponse[]): Progress {
  const seen = new Set<string>();
  const sorted = [...responses].sort((a, b) => a.answeredAt.localeCompare(b.answeredAt));
  const first = { correct: 0, answered: 0, accuracy: null as number | null };
  const repeats = { correct: 0, answered: 0, accuracy: null as number | null };
  const byCategory: Progress["byCategory"] = {
    portugues: { covered: 0, visible: questionsFor("portugues").length, correct: 0, answered: 0 },
    "legislacao-etica": { covered: 0, visible: questionsFor("legislacao-etica").length, correct: 0, answered: 0 },
    especificos: { covered: 0, visible: questionsFor("especificos").length, correct: 0, answered: 0 },
  };
  for (const response of sorted) {
    const question = getQuestion(response.questionId);
    if (!question || question.keyStatus !== "scored" || !response.choice) continue;
    const isFirst = !seen.has(question.id);
    if (isFirst) {
      seen.add(question.id);
      byCategory[question.category].covered++;
    }
    const bucket = isFirst ? first : repeats;
    bucket.answered++;
    if (response.result === "correct") bucket.correct++;
    byCategory[question.category].answered++;
    if (response.result === "correct") byCategory[question.category].correct++;
  }
  first.accuracy = first.answered ? first.correct / first.answered : null;
  repeats.accuracy = repeats.answered ? repeats.correct / repeats.answered : null;
  return { coverage: seen.size, visible: questionsFor("all").length, scorable: questionsFor("all").length, first, repeats, byCategory };
}
