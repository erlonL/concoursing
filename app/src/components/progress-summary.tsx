import { categoryLabel, type Category } from "@/lib/exam-public";
import type { Progress } from "@/lib/scoring";

function percent(value: number | null): string { return value === null ? "—" : `${Math.round(value * 100)}%`; }

export function ProgressSummary({ data }: { data: Progress }) {
  const categories: Category[] = ["portugues", "legislacao-etica", "especificos"];
  return <section aria-labelledby="progress-title" className="home-section progress-section">
    <div className="surface-card progress-card">
      <div className="card-title"><span className="card-icon" aria-hidden="true">▥</span><h2 id="progress-title">Seu progresso</h2></div>
      <div className="metric-grid">
        <div className="metric"><span>Cobertura</span><strong>{data.coverage}<small> / {data.visible}</small></strong><progress value={data.coverage} max={data.visible} aria-label="Cobertura geral" /><p>Questões únicas respondidas</p></div>
        <div className="metric"><span>Primeiras respostas</span><strong>{percent(data.first.accuracy)}</strong><progress value={data.first.correct} max={Math.max(data.first.answered, 1)} aria-label="Precisão nas primeiras respostas" /><p>{data.first.correct} de {data.first.answered} corretas</p></div>
        <div className="metric"><span>Repetições</span><strong>{percent(data.repeats.accuracy)}</strong><progress value={data.repeats.correct} max={Math.max(data.repeats.answered, 1)} aria-label="Precisão nas repetições" /><p>{data.repeats.correct} de {data.repeats.answered} corretas</p></div>
      </div>
      <div className="category-grid">{categories.map((category) => { const item = data.byCategory[category]; return <div className="category-progress" key={category}><div><strong>{categoryLabel(category)}</strong><span>{item.covered}/{item.visible}</span></div><progress value={item.covered} max={item.visible} aria-label={`Cobertura em ${categoryLabel(category)}`} /><small>{item.correct}/{item.answered} corretas entre pontuáveis</small></div>; })}</div>
    </div>
  </section>;
}
