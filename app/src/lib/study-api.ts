import { z } from "zod";
import {
  StudyError, deleteSession, advanceSession, answerQuestion, finishSession, getNote,
  isSaved, priorityCounts, reviewQuestion, saveEliminated, saveQuestionTime, saveNote, saveRemaining, sessionView, setSaved, startSession,
} from "./study-repository";
import { practiceUrl, resultsUrl } from "./paths";
import type { CategoryFilter, Letter } from "./exam-public";

// A browser-side stand-in for the former /api/study route: same operations and
// payloads, answered from localStorage so no server is needed.
const sessionInput = z.object({
  mode: z.enum(["review", "timed"]),
  category: z.enum(["all", "portugues", "legislacao-etica", "especificos"]),
  ordering: z.enum(["sequential", "shuffled"]),
  priority: z.enum(["random", "unseen", "missed"]).default("random"),
  count: z.int().min(1).max(69).optional(),
  secondsPerQuestion: z.int().min(1).max(3600).optional(),
});
const answerInput = z.object({ questionId: z.string(), choice: z.enum(["A", "B", "C", "D", "E"]).nullable(), actionId: z.uuid(), elapsedMilliseconds: z.int().min(0).optional() });
const timerInput = z.object({ questionId: z.string(), remainingSeconds: z.number().finite().optional(), elapsedMilliseconds: z.int().min(0).optional() });
const finishInput = z.object({ questionId: z.string().optional(), elapsedMilliseconds: z.int().min(0).optional() });
const noteInput = z.object({ body: z.string().max(10000) });
const eliminatedInput = z.object({ letters: z.array(z.enum(["A", "B", "C", "D", "E"])).max(5) });

type Init = { method?: string; body?: string; signal?: AbortSignal; headers?: Record<string, string>; keepalive?: boolean };

function dispatch(method: string, operation: string[], input: unknown): unknown {
  if (method === "GET") {
    if (operation.length === 2 && operation[0] === "sessions") return sessionView(operation[1]);
    if (operation.length === 4 && operation[0] === "sessions" && operation[2] === "review") return reviewQuestion(operation[1], operation[3]);
    if (operation.length === 1 && operation[0] === "pools") return priorityCounts();
    if (operation.length === 2 && operation[0] === "saved") return { saved: isSaved(operation[1]) };
    if (operation.length === 4 && operation[0] === "sessions" && operation[2] === "notes") return { body: getNote(operation[1], operation[3]) };
  }
  if (method === "POST") {
    if (operation.length === 1 && operation[0] === "sessions") {
      const parsed = sessionInput.parse(input);
      const session = startSession(parsed.mode, parsed.category as CategoryFilter, parsed.ordering, parsed.count, parsed.secondsPerQuestion, parsed.priority);
      return { session, url: practiceUrl(session.id) };
    }
    if (operation.length === 3 && operation[0] === "sessions") {
      const id = operation[1];
      if (operation[2] === "answer") {
        const parsed = answerInput.parse(input);
        answerQuestion(id, parsed.questionId, parsed.choice as Letter | null, parsed.actionId, parsed.elapsedMilliseconds);
        return sessionView(id);
      }
      if (operation[2] === "timer") {
        const parsed = timerInput.parse(input);
        if (parsed.elapsedMilliseconds !== undefined) saveQuestionTime(id, parsed.questionId, parsed.elapsedMilliseconds);
        else if (parsed.remainingSeconds !== undefined) saveRemaining(id, parsed.questionId, parsed.remainingSeconds);
        else throw new StudyError("Tempo não informado", 400);
        return sessionView(id);
      }
      if (operation[2] === "advance") { advanceSession(id); return sessionView(id); }
      if (operation[2] === "finish") {
        const parsed = finishInput.parse(input);
        if ((parsed.questionId === undefined) !== (parsed.elapsedMilliseconds === undefined)) throw new StudyError("Tempo ou questão não informado", 400);
        const session = finishSession(id, parsed.questionId !== undefined && parsed.elapsedMilliseconds !== undefined ? { questionId: parsed.questionId, elapsedMilliseconds: parsed.elapsedMilliseconds } : undefined);
        return { url: resultsUrl(session.id) };
      }
    }
    if (operation.length === 2 && operation[0] === "saved") return { saved: setSaved(operation[1], true) };
  }
  if (method === "DELETE") {
    if (operation.length === 2 && operation[0] === "saved") return { saved: setSaved(operation[1], false) };
    if (operation.length === 2 && operation[0] === "sessions") { deleteSession(operation[1]); return { deleted: true }; }
  }
  if (method === "PUT" && operation.length === 4 && operation[0] === "sessions" && operation[2] === "notes") {
    return { body: saveNote(operation[1], operation[3], noteInput.parse(input).body) };
  }
  if (method === "PUT" && operation.length === 4 && operation[0] === "sessions" && operation[2] === "eliminated") {
    return { letters: saveEliminated(operation[1], operation[3], eliminatedInput.parse(input).letters as Letter[]) };
  }
  throw new StudyError("Operação não encontrada", 404);
}

export async function studyFetch(path: string, init: Init = {}): Promise<Response> {
  const method = (init.method ?? "GET").toUpperCase();
  const operation = path.replace(/^\/api\/study\//, "").split("/").filter(Boolean).map(decodeURIComponent);
  try {
    const input = init.body ? JSON.parse(init.body) : {};
    return Response.json(dispatch(method, operation, input), { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const status = error instanceof StudyError ? error.status : error instanceof z.ZodError || error instanceof SyntaxError ? 400 : 500;
    return Response.json({ error: status === 500 ? "Erro interno" : (error as Error).message }, { status });
  }
}
