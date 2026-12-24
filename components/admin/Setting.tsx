"use client";

import { Check, LoaderCircle } from "lucide-react";
import { useOptimistic, useState, useTransition } from "react";

/**
 * Every admin setting saved by one click (Ben, 24/12: « on ne sait pas quelle
 * est la valeur actuelle », « quand on clique, ça ne réagit pas »). The
 * current value is always marked by a tick and a word, never by colour alone;
 * the choice moves at the click, then says « Enregistré » or why it was not.
 * An action given here returns a result and never redirects.
 */
export type SettingResult = { ok: boolean; message: string };
type SettingAction = (formData: FormData) => Promise<SettingResult | void>;
type Fields = Record<string, string | number>;

function useSetting(action: SettingAction, value: string, name: string, fields: Fields) {
  const [shown, show] = useOptimistic(value);
  const [pending, start] = useTransition();
  const [result, setResult] = useState<SettingResult | null>(null);

  const save = (next: string) => {
    if (pending) return;
    const data = new FormData();
    for (const [k, v] of Object.entries(fields)) data.set(k, String(v));
    data.set(name, next);
    setResult(null);
    start(async () => {
      show(next);
      let saved: SettingResult;
      try {
        saved = (await action(data)) ?? { ok: true, message: "Enregistré" };
      } catch {
        saved = { ok: false, message: "Non enregistré : réessayez, ou rechargez la page." };
      }
      start(() => setResult(saved));
    });
  };
  return { shown, pending, result, save };
}

/** « Enregistrement… », then the result, read aloud by screen readers. */
function Status({ pending, result, className = "" }: { pending: boolean; result: SettingResult | null; className?: string }) {
  return (
    <span role="status" className={`block min-h-4 text-xs font-semibold ${className} ${pending ? "text-muted" : result?.ok === false ? "text-red-800" : "text-emerald-800"}`}>
      {pending ? "Enregistrement…" : result?.message}
    </span>
  );
}

const TONES = { on: "bg-emerald-700 text-white", trial: "bg-[#2f6fb5] text-white", off: "bg-slate-600 text-white", plain: "bg-ink text-white" } as const;
export type ChoiceOption = { value: string; label: string; tone?: keyof typeof TONES };

/** One value among a few, side by side: the current one is filled and ticked. */
export function ChoiceSetting({ action, fields = {}, name, value, options, label }: { action: SettingAction; fields?: Fields; name: string; value: string; options: ChoiceOption[]; label: string }) {
  const { shown, pending, result, save } = useSetting(action, value, name, fields);
  return (
    <div>
      <div role="group" aria-label={label} aria-busy={pending} className="inline-flex flex-wrap gap-1 rounded-xl border border-line bg-slate-50 p-1 text-sm">
        {options.map((o) => {
          const on = o.value === shown;
          return (
            <button key={o.value} type="button" aria-pressed={on} disabled={pending} onClick={() => !on && save(o.value)} className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 font-semibold ${on ? TONES[o.tone ?? "plain"] : "text-ink-2 hover:bg-white"} ${pending ? "cursor-progress" : on ? "" : "cursor-pointer"}`}>
              {on && (pending ? <LoaderCircle className="size-3.5 animate-spin" aria-hidden /> : <Check className="size-3.5" aria-hidden />)}
              {o.label}
            </button>
          );
        })}
      </div>
      <Status pending={pending} result={result} className="mt-1" />
    </div>
  );
}

/** Yes or no: the state in words, and a switch that moves at the click. */
export function SwitchSetting({ action, fields = {}, name, on, values, label, detail, words = ["Activé", "Arrêté"] }: { action: SettingAction; fields?: Fields; name: string; on: boolean; /** What is sent for yes, then for no. */ values: [string, string]; label: string; detail?: string; words?: [string, string] }) {
  const { shown, pending, result, save } = useSetting(action, on ? values[0] : values[1], name, fields);
  const active = shown === values[0];
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="min-w-0 text-sm">
        <b>{label}</b>
        {detail && <span className="block text-xs text-muted">{detail}</span>}
        {(pending || result) && <Status pending={pending} result={result} />}
      </span>
      <button type="button" role="switch" aria-checked={active} aria-label={label} aria-busy={pending} disabled={pending} onClick={() => save(active ? values[1] : values[0])} className={`flex shrink-0 items-center gap-2 rounded-lg py-1 text-xs font-bold ${pending ? "cursor-progress" : "cursor-pointer"}`}>
        <span className={active ? "text-emerald-800" : "text-muted"}>{active ? words[0] : words[1]}</span>
        <span aria-hidden className={`relative h-6 w-11 rounded-full transition-colors ${active ? "bg-emerald-700" : "bg-slate-300"}`}>
          <span className={`absolute top-0.5 left-0.5 flex size-5 items-center justify-center rounded-full bg-white shadow transition-transform ${active ? "translate-x-5" : ""}`}>
            {pending ? <LoaderCircle className="size-3 animate-spin text-muted" /> : active ? <Check className="size-3 text-emerald-800" /> : null}
          </span>
        </span>
      </button>
    </div>
  );
}
