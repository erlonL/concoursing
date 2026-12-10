import { notFound } from "next/navigation";
import { QuestionCard } from "@/components/question-card";
import { getQuestion, isPracticeQuestion, revision } from "@/lib/exam";

export const dynamic = "force-dynamic";
export default async function QuestionPage({ params }: { params: Promise<{ revision: string; questionId: string }> }) {
  const { revision: requestedRevision, questionId } = await params;
  if (requestedRevision !== revision) notFound();
  const question = getQuestion(questionId);
  if (!question || !isPracticeQuestion(questionId)) notFound();
  return <div className="narrow-page"><div><span className="eyebrow">REVISÃO DE QUESTÃO</span><h1>Revisar questão</h1><QuestionCard question={question} showKey /></div></div>;
}
