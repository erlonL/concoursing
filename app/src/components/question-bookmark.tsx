"use client";

import { studyFetch } from "@/lib/study-api";
import { useEffect, useState } from "react";

export function QuestionBookmark({ questionId }: { questionId: string }) {
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    let live = true;
    studyFetch(`/api/study/saved/${questionId}`)
      .then(async (response) => { if (!response.ok) throw new Error(); return response.json(); })
      .then((data) => { if (live) { setSaved(Boolean(data.saved)); setBusy(false); } })
      .catch(() => { if (live) { setError("Não foi possível carregar o marcador."); setBusy(false); } });
    return () => { live = false; };
  }, [questionId]);
  async function toggle() {
    setBusy(true); setError("");
    try {
      const response = await studyFetch(`/api/study/saved/${questionId}`, { method: saved ? "DELETE" : "POST", headers: { "Content-Type": "application/json" }, body: saved ? undefined : "{}" });
      if (!response.ok) throw new Error();
      setSaved(!saved);
    } catch { setError("Não foi possível atualizar o marcador."); }
    finally { setBusy(false); }
  }
  return <div className="bookmark-control">
    <button className="bookmark-button" type="button" aria-label={saved ? "Remover dos salvos" : "Salvar questão"} title={saved ? "Remover dos salvos" : "Salvar questão"} aria-pressed={saved} disabled={busy} onClick={() => void toggle()}>
      <svg width="19" height="19" viewBox="0 0 24 24" fill={saved ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="M6 4h12v17l-6-4-6 4V4Z" /></svg>
    </button>
    {error && <span className="bookmark-error" role="alert">{error}</span>}
  </div>;
}
