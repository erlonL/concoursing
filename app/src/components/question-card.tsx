import { categoryLabel, letters, type Letter } from "@/lib/exam-public";
import type { Mark, PublicQuestion } from "@/lib/exam";

export function MarkedText({ value, marks = [] }: { value: string; marks?: Mark[] }) {
  const pieces: React.ReactNode[] = [];
  let offset = 0;
  for (const mark of marks) {
    pieces.push(value.slice(offset, mark.start));
    const content = value.slice(mark.start, mark.end);
    pieces.push(mark.kind === "underline" ? <u key={mark.start}>{content}</u> : <em key={mark.start}>{content}</em>);
    offset = mark.end;
  }
  pieces.push(value.slice(offset));
  return <>{pieces}</>;
}

export function QuestionCard({ question, selected, onSelect, showKey = false, disabled = false }: {
  question: PublicQuestion;
  selected?: Letter | null;
  onSelect?: (letter: Letter) => void;
  showKey?: boolean;
  disabled?: boolean;
}) {
  return <article className="question-card">
    <div className="question-meta">
      <span>Questão {question.number} de 70</span>
      <span>{categoryLabel(question.category)}</span>
      <span>PDF · p. {question.page}</span>
    </div>
    {question.keyStatus === "annulled" && <p className="annulled">Questão anulada pela FGV · disponível para estudo, fora da precisão</p>}
    <p className="question-stem"><MarkedText value={question.stem} marks={question.marks.stem} /></p>
    <fieldset className="options" disabled={disabled || !onSelect}>
      <legend className="sr-only">Alternativas da questão {question.number}</legend>
      {letters.map((letter) => <label key={letter} className={`option ${selected === letter ? "selected" : ""} ${showKey && question.key === letter ? "keyed" : ""}`}>
        <input type="radio" name={`q-${question.id}`} value={letter} checked={selected === letter} onChange={() => onSelect?.(letter)} />
        <span className="option-letter">{letter}</span>
        <span><MarkedText value={question.options[letter]} marks={question.marks[letter]} /></span>
      </label>)}
    </fieldset>
    {showKey && question.keyStatus === "scored" && <p className="key-line">Gabarito FGV: <strong>{question.key}</strong></p>}
  </article>;
}
