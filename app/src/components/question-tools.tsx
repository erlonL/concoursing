"use client";

import { studyFetch } from "@/lib/study-api";
import { useCallback, useEffect, useRef, useState } from "react";

export type Quote = { text: string; n: number };

const NOTE_LIMIT = 10000;

export function QuestionTools({ questionId, sessionId, quote }: { questionId: string; sessionId: string; quote?: Quote | null }) {
  const [note, setNote] = useState("");
  const [status, setStatus] = useState<"" | "saving" | "saved" | "error" | "load-error">("");
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const endpoint = `/api/study/sessions/${sessionId}/notes/${questionId}`;
  const latest = useRef("");
  const saved = useRef("");
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const chain = useRef<Promise<void>>(Promise.resolve());
  const hideTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  // Remember the fold state across questions in this browser tab.
  useEffect(() => { if (sessionStorage.getItem("notes-open") === "1") setOpen(true); }, []);

  useEffect(() => {
    let live = true;
    studyFetch(endpoint)
      .then(async (response) => { if (!response.ok) throw new Error(); return response.json(); })
      .then((data) => { if (live) { latest.current = saved.current = data.body; setNote(data.body); setLoading(false); } })
      .catch(() => { if (live) setStatus("load-error"); });
    return () => { live = false; };
  }, [endpoint]);

  const persist = useCallback((keepalive = false) => {
    const body = latest.current;
    if (body === saved.current) return;
    setStatus("saving");
    chain.current = chain.current.then(async () => {
      try {
        const response = await studyFetch(endpoint, { method: "PUT", keepalive, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ body }) });
        if (!response.ok) throw new Error();
        saved.current = body;
        if (latest.current === body) {
          setStatus("saved");
          clearTimeout(hideTimer.current);
          hideTimer.current = setTimeout(() => setStatus((current) => current === "saved" ? "" : current), 2000);
        }
      } catch { setStatus("error"); }
    });
  }, [endpoint]);

  // Flush any pending edit when leaving the question so nothing typed is lost.
  useEffect(() => () => {
    clearTimeout(timer.current);
    clearTimeout(hideTimer.current);
    if (latest.current !== saved.current) {
      void studyFetch(endpoint, { method: "PUT", keepalive: true, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ body: latest.current }) }).catch(() => {});
    }
  }, [endpoint]);

  function onChange(value: string) {
    setNote(value);
    latest.current = value;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => persist(), 800);
  }

  // A quote present at mount was already handled by an earlier instance.
  const handledQuote = useRef(quote?.n);
  const field = useRef<HTMLTextAreaElement>(null);
  const wantFocus = useRef(false);
  useEffect(() => {
    if (!quote || loading || handledQuote.current === quote.n) return;
    handledQuote.current = quote.n;
    const entry = `"${quote.text}" -> `;
    const base = latest.current.trimEnd();
    const next = base ? `${base}\n\n${entry}` : entry;
    if (next.length > NOTE_LIMIT) { setStatus("error"); return; }
    onChange(next);
    setOpen(true);
    sessionStorage.setItem("notes-open", "1");
    wantFocus.current = true;
  // onChange only touches refs and setters.
  }, [quote, loading]);
  // Focus once the panel is open and the new text is in the field.
  useEffect(() => {
    const textarea = field.current;
    if (!wantFocus.current || !open || !textarea) return;
    wantFocus.current = false;
    textarea.focus();
    textarea.setSelectionRange(textarea.value.length, textarea.value.length);
  }, [open, note]);

  const message = status === "saving" ? "Salvando…" : status === "saved" ? "✓ Salvo" : status === "error" ? "Não foi possível salvar. Tentando de novo ao editar." : status === "load-error" ? "Não foi possível carregar a anotação desta sessão. Recarregue para tentar novamente." : "";
  return <details className="tools-card" open={open} onToggle={(event) => { const next = event.currentTarget.open; setOpen(next); sessionStorage.setItem("notes-open", next ? "1" : "0"); }}>
    <summary><h2 id={`note-title-${questionId}`}>Anotações</h2></summary>
    <textarea ref={field} id={`note-${questionId}`} aria-labelledby={`note-title-${questionId}`} value={note} disabled={loading} onChange={(event) => onChange(event.target.value)} onBlur={() => { clearTimeout(timer.current); persist(); }} rows={6} maxLength={NOTE_LIMIT} placeholder="Registre seu raciocínio ou uma dúvida…" />
    <p className={`tool-status${status === "saved" || status === "saving" ? " subtle" : ""}`} role="status" aria-live="polite">{message}</p>
  </details>;
}
