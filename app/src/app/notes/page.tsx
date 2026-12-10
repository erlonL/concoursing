"use client";

import { notes } from "@/lib/study-repository";
import { categoryLabel, getQuestion } from "@/lib/exam";
import { noteUrl } from "@/lib/paths";
import { NotesArchive } from "@/components/notes-archive";
import { useClientValue } from "@/lib/use-client-value";

export default function NotesPage() {
  const items = useClientValue(() => notes());
  return <div className="narrow-page"><span className="eyebrow">SEU ESTUDO</span><h1>Notas</h1><p className="intro">Encontre suas anotações por conteúdo, questão ou área. Cada nota mantém o vínculo com a sessão em que foi escrita.</p>
    {!items ? <p className="muted" role="status">Carregando…</p> : items.length === 0 ? <div className="empty">Você ainda não escreveu notas.</div> : <NotesArchive entries={items.map((item) => {
      const question = getQuestion(item.questionId)!;
      return { href: noteUrl(item.sessionId, item.questionId), category: categoryLabel(question.category), sessionLabel: `Sessão de ${new Date(item.createdAt).toLocaleString("pt-BR")}`, stem: question.stem, body: item.body };
    })} />}
  </div>;
}
