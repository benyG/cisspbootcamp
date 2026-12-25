"use client";

import { X } from "lucide-react";
import { type ReactNode, useCallback, useEffect, useRef } from "react";

const HASH = "#plan-2027";

/** The line about the exam outline, and the window that lists what changes. The address `#plan-2027` opens it too. */
export function PlanChange({ date, title, children }: { date: string; title: string; children: ReactNode }) {
  const box = useRef<HTMLDialogElement>(null);
  const open = useCallback(() => { if (box.current && !box.current.open) { box.current.showModal(); box.current.scrollTop = 0; } }, []);

  useEffect(() => {
    const follow = () => { if (window.location.hash === HASH) open(); };
    follow();
    window.addEventListener("hashchange", follow);
    return () => window.removeEventListener("hashchange", follow);
  }, [open]);

  /** Without the hash, a reload does not open the window again. */
  const closed = () => { if (window.location.hash === HASH) window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search); };

  return (
    <>
      <p className="at-badge">À jour du plan d’examen du {date}. <button type="button" aria-haspopup="dialog" onClick={open}>Ce qui change</button></p>
      <dialog ref={box} className="at-modal" aria-labelledby="plan-2027-titre" onClose={closed} onClick={(e) => { if (e.target === box.current) box.current.close(); }}>
        <div className="at-modal-top"><h2 id="plan-2027-titre">{title}</h2><button type="button" aria-label="Fermer" onClick={() => box.current?.close()}><X size={22} aria-hidden /></button></div>
        <div className="at-modal-body">{children}</div>
      </dialog>
    </>
  );
}
