"use client";

import { Suspense, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { PracticeRunner } from "@/components/practice-runner";
import { PracticeSetup } from "@/components/practice-setup";
import { sessionView, StudyError } from "@/lib/study-repository";
import { resultsUrl } from "@/lib/paths";
import { useClientValue } from "@/lib/use-client-value";

function Session({ id }: { id: string }) {
  const router = useRouter();
  const view = useClientValue(() => { try { return sessionView(id); } catch (error) { if (error instanceof StudyError) return null; throw error; } }, [id]);
  const completed = view?.session.state === "completed";
  useEffect(() => { if (completed) router.replace(resultsUrl(id)); }, [completed, id, router]);
  if (view === undefined || completed) return <p className="muted" role="status">Carregando…</p>;
  if (view === null) return <div className="narrow-page"><h1>Sessão não encontrada</h1><p className="intro">Ela pode ter sido excluída ou estar salva em outro navegador.</p></div>;
  return <PracticeRunner initial={view} />;
}

function PracticeRoute() {
  const id = useSearchParams().get("id");
  if (id) return <Session id={id} />;
  return <div className="narrow-page"><span className="eyebrow">PRÁTICA</span><h1>Monte sua sessão</h1><p className="intro">Escolha uma área, o ritmo e a ordem. Seu avanço será salvo para retomar depois.</p><PracticeSetup /></div>;
}
export default function PracticePage() { return <Suspense fallback={null}><PracticeRoute /></Suspense>; }
