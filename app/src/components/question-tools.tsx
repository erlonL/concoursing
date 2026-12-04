"use client";

import { useEffect, useState } from "react";

export function QuestionTools({ questionId }: { questionId: string }) {
  const [saved, setSaved] = useState(false);
  const [note, setNote] = useState("");
  const [status, setStatus] = useState("");
  useEffect(() => {
    let live = true;
    Promise.all([fetch(`/api/study/saved/${questionId}`), fetch(`/api/study/notes/${questionId}`)])
      .then(async ([a, b]) => [await a.json(), await b.json()])
      .then(([a, b]) => { if (live) { setSaved(Boolean(a.saved)); setNote(b.body ?? ""); } })
      .catch(() => { if (live) setStatus("Não foi possível carregar suas anotações."); });
    return () => { live = false; };
  }, [questionId]);
  async function toggleSaved() {
    setStatus("");
    try {
      const response = await fetch(`/api/study/saved/${questionId}`, { method: saved ? "DELETE" : "POST", headers: { "Content-Type": "application/json" }, body: saved ? undefined : "{}" });
      if (!response.ok) throw new Error();
      setSaved(!saved);
    } catch { setStatus("Não foi possível atualizar o marcador."); }
  }
  async function storeNote() {
    setStatus("");
    try {
      const response = await fetch(`/api/study/notes/${questionId}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ body: note }) });
      if (!response.ok) throw new Error();
      setStatus("Nota salva.");
    } catch { setStatus("Não foi possível salvar a nota."); }
  }
  return <div className="tools-card"><h2>Seu estudo</h2><button className="button secondary full" type="button" onClick={() => void toggleSaved()}>{saved ? "★ Questão salva" : "☆ Salvar questão"}</button>
    <label htmlFor={`note-${questionId}`}>Nota pessoal</label>
    <textarea id={`note-${questionId}`} value={note} onChange={(event) => setNote(event.target.value)} rows={8} maxLength={10000} placeholder="Registre uma dúvida ou observação…" />
    <button className="button secondary full" type="button" onClick={() => void storeNote()}>Salvar nota</button>
    {status && <p className="tool-status" role="status">{status}</p>}
  </div>;
}
