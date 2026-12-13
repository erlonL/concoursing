import { notFound } from "next/navigation";
import { AgentChat } from "@/components/agent-chat";
import { QuestionCard } from "@/components/question-card";
import { getQuestion, isPracticeQuestion, questions, revision, toPublicQuestion } from "@/lib/exam";

export const dynamicParams = false;
export function generateStaticParams() {
  return questions.filter((q) => isPracticeQuestion(q.id)).map((q) => ({ revision, questionId: q.id }));
}
export default async function QuestionPage({ params }: { params: Promise<{ revision: string; questionId: string }> }) {
  const { revision: requestedRevision, questionId } = await params;
  if (requestedRevision !== revision) notFound();
  const question = getQuestion(questionId);
  if (!question || !isPracticeQuestion(questionId)) notFound();
  return <div className="narrow-page"><div><span className="eyebrow">REVISÃO DE QUESTÃO</span><h1>Revisar questão</h1><QuestionCard question={question} showKey /><AgentChat question={toPublicQuestion(question, true)} keyContext={{ key_status: "revealed", official_key: question.key, learner_answer: null }} /></div></div>;
}
