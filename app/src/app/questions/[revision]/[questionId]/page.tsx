import { notFound } from "next/navigation";
import { QuestionCard } from "@/components/question-card";
import { QuestionTools } from "@/components/question-tools";
import { getQuestion, revision } from "@/lib/exam";

export const dynamic = "force-dynamic";
export default async function QuestionPage({ params }: { params: Promise<{ revision: string; questionId: string }> }) {
  const { revision: requestedRevision, questionId } = await params;
  if (requestedRevision !== revision) notFound();
  const question = getQuestion(questionId);
  if (!question) notFound();
  return <div className="runner-layout"><div><span className="eyebrow">REVISÃO DE QUESTÃO</span><h1>Questão {question.number}</h1><QuestionCard question={question} showKey /></div><aside className="study-sidebar"><QuestionTools questionId={question.id} /></aside></div>;
}
