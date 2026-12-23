"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

type Pending = { text: string; top: number; left: number };

// The stem paragraph, plus a button pinned to its start that sends the selected text to the notes.
export function QuotableStem({ children, onQuote }: { children: React.ReactNode; onQuote: (text: string) => void }) {
  const stem = useRef<HTMLParagraphElement>(null);
  const [pending, setPending] = useState<Pending | null>(null);

  useEffect(() => {
    // While the left button is held the selection is still being dragged: offer nothing yet.
    let dragging = false;
    function update() {
      const selection = window.getSelection();
      const root = stem.current;
      if (dragging || !root || !selection || selection.rangeCount === 0 || selection.isCollapsed) { setPending(null); return; }
      const text = selection.toString().replace(/\s+/g, " ").trim();
      if (!text || !root.contains(selection.getRangeAt(0).commonAncestorContainer)) { setPending(null); return; }
      const rect = root.getBoundingClientRect();
      setPending({ text, top: Math.max(8, rect.top - 36), left: rect.left });
    }
    function onMouseDown(event: MouseEvent) {
      if (event.button !== 0 || (event.target as Element).closest?.(".quote-button")) return;
      dragging = true;
      setPending(null);
    }
    function onMouseUp(event: MouseEvent) {
      if (event.button !== 0 || !dragging) return;
      dragging = false;
      // Let the browser finish updating the selection (double and triple clicks) first.
      setTimeout(update, 0);
    }
    function onBlur() { dragging = false; }
    document.addEventListener("selectionchange", update);
    document.addEventListener("mousedown", onMouseDown);
    document.addEventListener("mouseup", onMouseUp);
    window.addEventListener("blur", onBlur);
    window.addEventListener("scroll", update, true);
    window.addEventListener("resize", update);
    return () => {
      document.removeEventListener("selectionchange", update);
      document.removeEventListener("mousedown", onMouseDown);
      document.removeEventListener("mouseup", onMouseUp);
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("scroll", update, true);
      window.removeEventListener("resize", update);
    };
  }, []);

  return <>
    <p className="question-stem" ref={stem}>{children}</p>
    {pending && createPortal(
      // Keeping mousedown from stealing focus preserves the selection until the click lands.
      <button type="button" className="quote-button" style={{ top: pending.top, left: pending.left }} onMouseDown={(event) => event.preventDefault()}
        onClick={() => { onQuote(pending.text); window.getSelection()?.removeAllRanges(); setPending(null); }}>
        <svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true"><path d="M2.5 13.5l.7-3L11 2.7a1.4 1.4 0 0 1 2 2L5.5 12.8z" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" /></svg>
        Anotar
      </button>,
      document.body,
    )}
  </>;
}
