"use client";

import { studyFetch } from "@/lib/study-api";
import { useCallback, useEffect, useRef, useState } from "react";

export function QuestionTools({ questionId, sessionId }: { questionId: string; sessionId: string }) {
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

  const message = status === "saving" ? "Salvando…" : status === "saved" ? "✓ Salvo" : status === "error" ? "Não foi possível salvar. Tentando de novo ao editar." : status === "load-error" ? "Não foi possível carregar a anotação desta sessão. Recarregue para tentar novamente." : "";
  return <details className="tools-card" open={open} onToggle={(event) => { const next = event.currentTarget.open; setOpen(next); sessionStorage.setItem("notes-open", next ? "1" : "0"); }}>
    <summary><h2 id={`note-title-${questionId}`}>Anotações</h2></summary>
    <textarea id={`note-${questionId}`} aria-labelledby={`note-title-${questionId}`} value={note} disabled={loading} onChange={(event) => onChange(event.target.value)} onBlur={() => { clearTimeout(timer.current); persist(); }} rows={6} maxLength={10000} placeholder="Registre seu raciocínio ou uma dúvida…" />
    <p className={`tool-status${status === "saved" || status === "saving" ? " subtle" : ""}`} role="status" aria-live="polite">{message}</p>
  </details>;
}
