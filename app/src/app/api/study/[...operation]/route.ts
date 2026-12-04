import { NextResponse } from "next/server";
import { z } from "zod";
import {
  StudyError, advanceSession, answerQuestion, finishSession, getNote,
  isSaved, saveNote, saveRemaining, sessionView, setSaved, startSession,
} from "@/lib/db/study-repository";
import type { CategoryFilter, Letter } from "@/lib/exam";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ operation: string[] }> };
const sessionInput = z.object({
  mode: z.enum(["review", "timed"]),
  category: z.enum(["all", "portugues", "legislacao-etica", "especificos"]),
  ordering: z.enum(["sequential", "shuffled"]),
});
const answerInput = z.object({ questionId: z.string(), choice: z.enum(["A", "B", "C", "D", "E"]).nullable(), actionId: z.uuid() });
const timerInput = z.object({ questionId: z.string(), remainingSeconds: z.number().finite() });
const noteInput = z.object({ body: z.string().max(10000) });

function checkOrigin(request: Request): void {
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) throw new StudyError("Origem da solicitação inválida", 403);
}
async function body(request: Request): Promise<unknown> {
  try { return await request.json(); }
  catch { throw new StudyError("JSON inválido", 400); }
}
function reply(work: () => unknown): NextResponse {
  try { return NextResponse.json(work(), { headers: { "Cache-Control": "no-store" } }); }
  catch (error) {
    const status = error instanceof StudyError ? error.status : error instanceof z.ZodError ? 400 : 500;
    return NextResponse.json({ error: status === 500 ? "Erro interno" : (error as Error).message }, { status });
  }
}

export async function GET(_request: Request, context: Context) {
  const { operation } = await context.params;
  return reply(() => {
    if (operation.length === 2 && operation[0] === "sessions") return sessionView(operation[1]);
    if (operation.length === 2 && operation[0] === "saved") return { saved: isSaved(operation[1]) };
    if (operation.length === 2 && operation[0] === "notes") return { body: getNote(operation[1]) };
    throw new StudyError("Operação não encontrada", 404);
  });
}

export async function POST(request: Request, context: Context) {
  const { operation } = await context.params;
  try { checkOrigin(request); } catch (error) { return reply(() => { throw error; }); }
  const input = await body(request).catch((error) => error);
  if (input instanceof Error) return reply(() => { throw input; });
  return reply(() => {
    if (operation.length === 1 && operation[0] === "sessions") {
      const parsed = sessionInput.parse(input);
      const session = startSession(parsed.mode, parsed.category as CategoryFilter, parsed.ordering);
      return { session, url: `/practice/${session.id}` };
    }
    if (operation.length === 3 && operation[0] === "sessions") {
      const id = operation[1];
      if (operation[2] === "answer") {
        const parsed = answerInput.parse(input);
        answerQuestion(id, parsed.questionId, parsed.choice as Letter | null, parsed.actionId);
        return sessionView(id);
      }
      if (operation[2] === "timer") {
        const parsed = timerInput.parse(input);
        saveRemaining(id, parsed.questionId, parsed.remainingSeconds);
        return sessionView(id);
      }
      if (operation[2] === "advance") {
        advanceSession(id);
        return sessionView(id);
      }
      if (operation[2] === "finish") {
        const session = finishSession(id);
        return { url: `/results/${session.id}` };
      }
    }
    if (operation.length === 2 && operation[0] === "saved") return { saved: setSaved(operation[1], true) };
    throw new StudyError("Operação não encontrada", 404);
  });
}

export async function DELETE(request: Request, context: Context) {
  const { operation } = await context.params;
  return reply(() => {
    checkOrigin(request);
    if (operation.length === 2 && operation[0] === "saved") return { saved: setSaved(operation[1], false) };
    throw new StudyError("Operação não encontrada", 404);
  });
}

export async function PUT(request: Request, context: Context) {
  const { operation } = await context.params;
  try { checkOrigin(request); } catch (error) { return reply(() => { throw error; }); }
  const input = await body(request).catch((error) => error);
  if (input instanceof Error) return reply(() => { throw input; });
  return reply(() => {
    if (operation.length === 2 && operation[0] === "notes") return { body: saveNote(operation[1], noteInput.parse(input).body) };
    throw new StudyError("Operação não encontrada", 404);
  });
}
