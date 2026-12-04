"use client";

import { useId, useRef, useState } from "react";
import { PracticeSetup } from "./practice-setup";

export function PracticeLauncher({ label, className }: { label: string; className: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [open, setOpen] = useState(false);

  return <>
    <button type="button" className={className} onClick={() => { setOpen(true); dialog.current?.showModal(); }}>{label}</button>
    <dialog ref={dialog} className="setup-dialog" aria-labelledby={titleId} onClose={() => setOpen(false)} onClick={(event) => { if (event.target === dialog.current) dialog.current.close(); }}>
      <div className="setup-dialog-inner">
        <div className="setup-dialog-heading"><div><span className="eyebrow">Prática</span><h2 id={titleId}>Monte sua sessão</h2></div><button type="button" className="dialog-close" aria-label="Fechar" onClick={() => dialog.current?.close()}>×</button></div>
        {open && <PracticeSetup />}
      </div>
    </dialog>
  </>;
}
