"use client";
import { useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";

const MIN = 0.25, MAX = 0.75;
const clamp = (v: number) => Math.min(MAX, Math.max(MIN, v));

/** Two metric cards; the right card's left edge can be dragged to rebalance widths. */
export function ResizableMetrics({ left, right }: { left: ReactNode; right: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [ratio, setRatio] = useState(0.5); // left card share
  const move = (e: PointerEvent<HTMLDivElement>) => {
    if (!e.currentTarget.hasPointerCapture(e.pointerId) || !ref.current) return;
    const box = ref.current.getBoundingClientRect();
    setRatio(clamp((e.clientX - box.left) / box.width));
  };
  const key = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "ArrowLeft") setRatio((r) => clamp(r - 0.05));
    else if (e.key === "ArrowRight") setRatio((r) => clamp(r + 0.05));
    else return;
    e.preventDefault();
  };
  return <div ref={ref} className="result-grid results-metrics resizable-metrics" style={{ "--split-left": `${ratio}fr`, "--split-right": `${1 - ratio}fr` } as React.CSSProperties}>
    {left}
    <div className="metric-right">
      <div className="metric-resize-handle" role="separator" aria-orientation="vertical" aria-label="Redimensionar cartões" aria-valuemin={MIN * 100} aria-valuemax={MAX * 100} aria-valuenow={Math.round(ratio * 100)} tabIndex={0}
        onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)} onPointerMove={move} onKeyDown={key} />
      {right}
    </div>
  </div>;
}
