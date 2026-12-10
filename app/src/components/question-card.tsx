import { QuestionBookmark } from "./question-bookmark";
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
    <div className="question-heading"><div className="question-meta"><span>{categoryLabel(question.category)}</span></div><QuestionBookmark key={question.id} questionId={question.id} /></div>
    <p className="question-stem"><MarkedText value={question.stem} marks={question.marks.stem} /></p>
    <fieldset className="options" disabled={disabled || !onSelect}>
      <legend className="sr-only">Alternativas</legend>
      {letters.map((letter) => {
        const scored = showKey && question.keyStatus === "scored";
        const isKey = scored && question.key === letter;
        const isWrong = scored && selected === letter && !isKey;
        const tag = isKey ? (selected === letter ? "✓ Sua resposta · Gabarito" : "✓ Gabarito") : isWrong ? "✗ Sua resposta" : null;
        return <label key={letter} className={`option ${selected === letter ? "selected" : ""} ${showKey && question.key === letter ? "keyed" : ""} ${isWrong ? "wrong" : ""}`}>
          <input type="radio" name={`q-${question.id}`} value={letter} checked={selected === letter} onChange={onSelect ? () => onSelect(letter) : undefined} readOnly={!onSelect} />
          <span className="option-letter">{letter}</span>
          <span className="option-text"><MarkedText value={question.options[letter]} marks={question.marks[letter]} /></span>
          {tag && <span className={`option-tag ${isWrong ? "wrong" : "keyed"}`}>{tag}</span>}
        </label>;
      })}
    </fieldset>
  </article>;
}
