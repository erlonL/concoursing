"use client";

import { useEffect, useState } from "react";

export function QuestionTools({ questionId, sessionId }: { questionId: string; sessionId: string }) {
  const [note, setNote] = useState("");
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const endpoint = `/api/study/sessions/${sessionId}/notes/${questionId}`;
  useEffect(() => {
    let live = true;
    fetch(endpoint)
      .then(async (response) => { if (!response.ok) throw new Error(); return response.json(); })
      .then((data) => { if (live) { setNote(data.body); setLoading(false); } })
      .catch(() => { if (live) setStatus("Não foi possível carregar a anotação desta sessão. Recarregue para tentar novamente."); });
    return () => { live = false; };
  }, [endpoint]);
  async function storeNote() {
    setSaving(true); setStatus("");
    try {
      const response = await fetch(endpoint, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ body: note }) });
      if (!response.ok) throw new Error();
      setStatus("Nota salva nesta sessão.");
    } catch { setStatus("Não foi possível salvar a nota."); }
    finally { setSaving(false); }
  }
  return <div className="tools-card"><h2>Anotação desta sessão</h2>
    <label className="sr-only" htmlFor={`note-${questionId}`}>Anotação desta sessão</label>
    <textarea id={`note-${questionId}`} value={note} disabled={loading || saving} onChange={(event) => setNote(event.target.value)} rows={6} maxLength={10000} placeholder="Registre seu raciocínio ou uma dúvida…" />
    <button className="button secondary full" type="button" disabled={loading || saving} onClick={() => void storeNote()}>{saving ? "Salvando…" : "Salvar nota"}</button>
    {status && <p className="tool-status" role="status">{status}</p>}
  </div>;
}
