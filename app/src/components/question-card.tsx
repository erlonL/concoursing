import { QuestionBookmark } from "./question-bookmark";
import { categoryLabel, letters, type Letter } from "@/lib/exam-public";
import type { Mark, PublicQuestion } from "@/lib/exam";
import { layoutStem } from "@/lib/stem-layout";
import { QuotableStem } from "./quotable-stem";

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

export function QuestionCard({ question, selected, onSelect, onDeselect, showKey = false, disabled = false, eliminated = [], onToggleEliminated, onQuote }: {
  question: PublicQuestion;
  selected?: Letter | null;
  onSelect?: (letter: Letter) => void;
  onDeselect?: () => void;
  showKey?: boolean;
  disabled?: boolean;
  eliminated?: Letter[];
  onToggleEliminated?: (letter: Letter) => void;
  onQuote?: (text: string) => void;
}) {
  return <article className="question-card">
    <div className="question-heading"><div className="question-meta"><span>{categoryLabel(question.category)}</span></div><QuestionBookmark key={question.id} questionId={question.id} /></div>
    {onQuote
      ? <QuotableStem onQuote={onQuote}><MarkedText value={layoutStem(question.id, question.stem)} marks={question.marks.stem} /></QuotableStem>
      : <p className="question-stem"><MarkedText value={layoutStem(question.id, question.stem)} marks={question.marks.stem} /></p>}
    <fieldset className="options" disabled={disabled || !onSelect}>
      <legend className="sr-only">Alternativas</legend>
      {letters.map((letter) => {
        const scored = showKey && question.keyStatus === "scored";
        const isKey = scored && question.key === letter;
        const isWrong = scored && selected === letter && !isKey;
        const tag = isKey ? (selected === letter ? "✓ Sua resposta · Gabarito" : "✓ Gabarito") : isWrong ? "✗ Sua resposta" : null;
        const isEliminated = eliminated.includes(letter) && !(showKey && question.key === letter);
        const canToggle = onToggleEliminated && !disabled;
        return <label key={letter} className={`option ${selected === letter ? "selected" : ""} ${showKey && question.key === letter ? "keyed" : ""} ${isWrong ? "wrong" : ""} ${isEliminated ? "eliminated" : ""}`}>
          <input type="radio" name={`q-${question.id}`} value={letter} checked={selected === letter} onChange={onSelect ? () => onSelect(letter) : undefined} onClick={onDeselect && selected === letter ? onDeselect : undefined} readOnly={!onSelect} />
          <span className="option-letter">{letter}</span>
          <span className="option-text"><MarkedText value={question.options[letter]} marks={question.marks[letter]} /></span>
          {tag && <span className={`option-tag ${isWrong ? "wrong" : "keyed"}`}>{tag}</span>}
          {canToggle && <button type="button" className="option-eliminate" aria-label={isEliminated ? `Desfazer descarte da alternativa ${letter}` : `Descartar alternativa ${letter}`} title={isEliminated ? "Desfazer descarte" : "Descartar alternativa"} onClick={(event) => { event.preventDefault(); onToggleEliminated(letter); }}>
            {isEliminated
              ? <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M3 8a5 5 0 1 0 1.8-3.8M3 2.5v3h3" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
              : <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><circle cx="8" cy="8" r="5.5" fill="none" stroke="currentColor" strokeWidth="1.6" /><path d="M4.1 11.9 11.9 4.1" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>}
          </button>}
        </label>;
      })}
    </fieldset>
  </article>;
}
