import { notFound, redirect } from "next/navigation";
import { PracticeRunner } from "@/components/practice-runner";
import { sessionView, StudyError } from "@/lib/db/study-repository";

export const dynamic = "force-dynamic";
export default async function SessionPage({ params }: { params: Promise<{ sessionId: string }> }) {
  const { sessionId } = await params;
  let view: ReturnType<typeof sessionView>;
  try { view = sessionView(sessionId); }
  catch (error) { if (error instanceof StudyError && error.status === 404) notFound(); throw error; }
  if (view.session.state === "completed") redirect(`/results/${sessionId}`);
  return <PracticeRunner initial={view} />;
}
