import { notes } from "@/lib/db/study-repository";
import { categoryLabel, getQuestion } from "@/lib/exam";
import { NotesArchive } from "@/components/notes-archive";

export const dynamic = "force-dynamic";
export default function NotesPage() {
  const items = notes();
  return <div className="narrow-page"><span className="eyebrow">SEU ESTUDO</span><h1>Notas</h1><p className="intro">Encontre suas anotações por conteúdo, questão ou área. Cada nota mantém o vínculo com a sessão em que foi escrita.</p>
    {items.length === 0 ? <div className="empty">Você ainda não escreveu notas.</div> : <NotesArchive entries={items.map((item) => {
      const question = getQuestion(item.questionId)!;
      return { href: `/notes/${item.sessionId ?? "legacy"}/${item.questionId}`, category: categoryLabel(question.category), sessionLabel: item.createdAt ? `Sessão de ${new Date(item.createdAt).toLocaleString("pt-BR")}` : "Anotação anterior", stem: question.stem, body: item.body };
    })} />}
  </div>;
}
