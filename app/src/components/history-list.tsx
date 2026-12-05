"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { PracticeLauncher } from "./practice-launcher";

export type HistoryEntry = { id: string; title: string; details: string; active: boolean };
export function HistoryList({ entries }: { entries: HistoryEntry[] }) {
  const [items, setItems] = useState(entries);
  const [action, setAction] = useState<{ item: HistoryEntry; kind: "finish" | "delete" } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const router = useRouter();
  useEffect(() => setItems(entries), [entries]);
  function choose(item: HistoryEntry, kind: "finish" | "delete") {
    setAction({ item, kind }); setError(""); dialog.current?.showModal();
  }
  async function confirm() {
    if (!action || busy) return;
    setBusy(true); setError("");
    try {
      const response = await fetch(`/api/study/sessions/${action.item.id}${action.kind === "finish" ? "/finish" : ""}`, { method: action.kind === "finish" ? "POST" : "DELETE", headers: { "Content-Type": "application/json" }, body: action.kind === "finish" ? "{}" : undefined });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Não foi possível atualizar a sessão.");
      setItems((prior) => action.kind === "delete" ? prior.filter((item) => item.id !== action.item.id) : prior.map((item) => item.id === action.item.id ? { ...item, active: false } : item));
      dialog.current?.close(); router.refresh();
    } catch (cause) { setError((cause as Error).message); }
    finally { setBusy(false); }
  }
  return <>
    {items.length === 0 ? <div className="empty">Você ainda não tem sessões no histórico. <PracticeLauncher label="Começar agora" className="text-link text-button" /></div> : <div className="history-list">{items.map((item) => <article key={item.id} className="history-row history-entry">
      <Link className="history-session-link" href={item.active ? `/practice/${item.id}` : `/results/${item.id}`}><div><strong>{item.title}</strong><small>{item.details}</small></div><span>{item.active ? "Retomar →" : "Resultado →"}</span></Link>
      <div className="history-actions">{item.active && <button className="text-button" onClick={() => choose(item, "finish")}>Encerrar sessão</button>}<button className="text-button danger-link" onClick={() => choose(item, "delete")}>Excluir</button></div>
    </article>)}</div>}
    <dialog ref={dialog} className="setup-dialog" aria-labelledby={titleId} onClose={() => { setAction(null); setError(""); }} onCancel={(event) => { if (busy) event.preventDefault(); }} onClick={(event) => { if (!busy && event.target === dialog.current) dialog.current.close(); }}>
      <div className="setup-dialog-inner"><h2 id={titleId}>{action?.kind === "delete" ? "Excluir sessão?" : "Encerrar sessão?"}</h2><p>{action?.item.title}</p><p>{action?.kind === "delete" ? "A sessão, suas respostas e anotações serão excluídas. As questões salvas permanecem." : "As questões que você não respondeu ficarão sem resposta. A sessão continuará no histórico para consultar o resultado."}</p>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="actions"><button className="button secondary" disabled={busy} onClick={() => dialog.current?.close()}>Cancelar</button><button className="button primary" disabled={busy} onClick={() => void confirm()}>{busy ? "Salvando…" : action?.kind === "delete" ? "Excluir sessão" : "Encerrar sessão"}</button></div>
      </div>
    </dialog>
  </>;
}
