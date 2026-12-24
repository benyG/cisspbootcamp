"use client";

import { LoaderCircle } from "lucide-react";
import { type ButtonHTMLAttributes, useEffect, useState } from "react";
import { useFormStatus } from "react-dom";

/**
 * The button of every admin form saved by a server action (Ben, 24/12): from
 * the click until the page is up to date, it turns and the form cannot be
 * sent twice. In a form with several buttons, only the one clicked turns.
 */
export function SubmitButton({ children, className = "", disabled, ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  const { pending } = useFormStatus();
  const [clicked, setClicked] = useState(false);
  useEffect(() => {
    if (!pending) setClicked(false);
  }, [pending]);
  const mine = pending && clicked;
  return (
    <button {...props} onClick={() => setClicked(true)} disabled={disabled || pending} aria-busy={mine || undefined} className={`${className}${pending ? " cursor-progress opacity-70" : ""}`}>
      {mine && <LoaderCircle className="mr-1.5 inline size-3.5 animate-spin" aria-hidden />}
      {children}
    </button>
  );
}
