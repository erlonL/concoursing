"use client";

import Link from "next/link";
import { useState } from "react";

export type NoteEntry = { href: string; category: string; sessionLabel: string; stem: string; body: string };

export function NotesArchive({ entries }: { entries: NoteEntry[] }) {
  const [search, setSearch] = useState("");
  const query = search.toLocaleLowerCase("pt-BR").trim();
  const filtered = entries.filter((entry) => `${entry.category} ${entry.stem} ${entry.body} ${entry.sessionLabel}`.toLocaleLowerCase("pt-BR").includes(query));
  return <>
    <label className="archive-search" htmlFor="notes-search">Buscar nas anotações<input id="notes-search" type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Texto, questão ou área de estudo" /></label>
    <p className="muted" role="status">{filtered.length} {filtered.length === 1 ? "anotação" : "anotações"}</p>
    <div className="history-list">{filtered.map((entry) => <Link href={entry.href} key={entry.href} className="surface-card note-preview"><div className="note-preview-meta"><span>{entry.category}</span><span>{entry.sessionLabel}</span></div><h2>{entry.stem.slice(0, 145)}{entry.stem.length > 145 ? "…" : ""}</h2><p>{entry.body.slice(0, 220)}{entry.body.length > 220 ? "…" : ""}</p><span className="text-link">Abrir anotação →</span></Link>)}</div>
    {filtered.length === 0 && <div className="empty">Nenhuma anotação encontrada para esta busca.</div>}
  </>;
}
