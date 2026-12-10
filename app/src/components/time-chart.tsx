"use client";

import { useState } from "react";
import { formatDuration } from "@/lib/timer";

export type TimePoint = { label: string; ms: number | null; outcome: "Correta" | "Incorreta" | "Sem resposta" };

const kind = (outcome: TimePoint["outcome"]) => outcome === "Correta" ? "correct" : outcome === "Incorreta" ? "incorrect" : "unanswered";

function niceMax(seconds: number) {
  const steps = [10, 20, 30, 60, 120, 180, 300, 600, 900, 1800, 3600];
  return steps.find((step) => step >= seconds) ?? Math.ceil(seconds / 3600) * 3600;
}

export function TimeChart({ points }: { points: TimePoint[] }) {
  const [active, setActive] = useState<number | null>(null);
  const [last, setLast] = useState(0);
  const show = (index: number | null) => { setActive(index); if (index !== null) setLast(index); };
  const max = niceMax(Math.max(0, ...points.map((point) => (point.ms ?? 0) / 1000)));
  const point = points[last];
  return <figure className="time-chart" aria-label="Tempo por questão">
    {point && <div className={`time-chart-readout${active === null ? "" : " visible"}`} aria-live="polite"><span className="tip-label">{point.label}</span> · {formatDuration(point.ms)} · <i className={`dot ${kind(point.outcome)}`} />{point.outcome}</div>}
    <div className="time-chart-plot">
      <div className="time-chart-bars" onMouseLeave={() => show(null)}>
        {points.map((item, index) => <button type="button" key={index} className={`time-bar ${kind(item.outcome)}${active === index ? " active" : ""}`}
          aria-label={`${item.label}: ${formatDuration(item.ms)}, ${item.outcome}`}
          onMouseEnter={() => show(index)} onFocus={() => show(index)} onBlur={() => show(null)}>
          <span style={{ height: `${Math.max(item.ms === null ? 0 : 3, ((item.ms ?? 0) / 1000 / max) * 100)}%` }} />
        </button>)}
      </div>
    </div>
  </figure>;
}
