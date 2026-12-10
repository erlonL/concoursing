import bankJson from "@/data/exam-r1.json";
import manifestJson from "@/data/exam-r1.manifest.json";
import type { Category, CategoryFilter, Letter } from "./exam-public";

export type { Category, CategoryFilter, Letter } from "./exam-public";
export { categoryLabel, examLabel, letters } from "./exam-public";
export type Mark = { start: number; end: number; kind: "underline" | "italic" };
export type ExamQuestion = {
  id: string;
  number: number;
  revision: string;
  category: Category;
  page: number;
  stem: string;
  options: Record<Letter, string>;
  marks: Partial<Record<Letter | "stem", Mark[]>>;
  keyStatus: "scored" | "annulled";
  key: Letter | null;
};
export type PublicQuestion = Omit<ExamQuestion, "key" | "number" | "page"> & { key?: Letter | null };

const bank = bankJson as unknown as { revision: string; questions: ExamQuestion[] };
export const manifest = manifestJson;
export const revision = bank.revision;
export const questions = bank.questions;

if (questions.length !== 70 || questions.filter((q) => q.keyStatus === "scored").length !== 69) {
  throw new Error("Frozen exam bank failed its count gate");
}

const byId = new Map(questions.map((q) => [q.id, q]));
export function getQuestion(id: string): ExamQuestion | undefined {
  return byId.get(id);
}
export function isPracticeQuestion(id: string): boolean {
  const question = getQuestion(id);
  return question?.keyStatus === "scored" && question.key !== null;
}
export function questionsFor(category: CategoryFilter): ExamQuestion[] {
  return questions.filter((q) => isPracticeQuestion(q.id) && (category === "all" || q.category === category));
}
export function toPublicQuestion(question: ExamQuestion, revealKey: boolean): PublicQuestion {
  const { key, number: _number, page: _page, ...safe } = question;
  void _number; void _page;
  return revealKey ? { ...safe, key } : safe;
}
