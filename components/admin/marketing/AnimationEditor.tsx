"use client";

import { ArrowDown, ArrowUp, Cloud, Download, Film, Plus, Save, Trash2 } from "lucide-react";
import { useEffect, useMemo, useState, useTransition } from "react";

import { refreshAnimation, renderAnimation, saveAnimation } from "@/app/admin/marketing/animations/actions";
import { AnimationPlayer } from "@/components/admin/marketing/AnimationPlayer";
import type { MotionKit } from "@/lib/marketing/motion/draw";
import { canExportMp4, exportMp4, uploadMp4 } from "@/lib/marketing/motion/export";
import type { AnimationView } from "@/lib/marketing/motion/server";
import { MOTION_FORMATS, type MotionFormat, SCENE_TYPES, type Scene, type SceneType, type Storyboard, storyboardSchema, totalSeconds } from "@/lib/marketing/motion/storyboard";

const SCENE_LABEL: Record<SceneType, string> = { hook: "Accroche", figure: "Chiffre", list: "Liste", product: "Écran du produit", statement: "Affirmation", cta: "Appel à l'action" };
const input = "rounded-lg border border-line px-3 py-2 text-base";
const ghost = "inline-flex items-center gap-1.5 rounded-lg border border-line bg-white px-3 py-2 text-sm font-semibold hover:border-ink disabled:opacity-50";
const primary = "inline-flex items-center gap-1.5 rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-white disabled:opacity-50";

function blank(type: SceneType): Scene {
  switch (type) {
    case "hook": return { type, seconds: 3, text: "Votre accroche", keyword: "" };
    case "statement": return { type, seconds: 3, text: "Votre affirmation", keyword: "" };
    case "figure": return { type, seconds: 3, value: "15 jours", label: "La légende du chiffre" };
    case "list": return { type, seconds: 4, title: "Le titre", items: ["Premier point", "Deuxième point"] };
    case "product": return { type, seconds: 4, title: "Le titre", caption: "Ce que la personne y trouve", heading: "Titre de l'écran", rows: ["Première ligne", "Deuxième ligne"], button: "Commencer" };
    case "cta": return { type, seconds: 3, text: "Faites le premier pas", button: "Je commence", url: "" };
  }
}

const lines = (v: string) => v.split("\n").map((l) => l.trim()).filter(Boolean);

/**
 * The animation editor (Ben, 28/11): the preview, every scene's words, the
 * order of the scenes, then the MP4. Every action here is also open to an
 * agent through the MCP plug (tool « animations »).
 */
export function AnimationEditor({ initial, kit, headless }: { initial: AnimationView; kit: MotionKit; headless: boolean }) {
  const [animation, setAnimation] = useState(initial);
  const [title, setTitle] = useState(initial.title);
  const [format, setFormat] = useState<MotionFormat>(initial.format);
  const [scenes, setScenes] = useState<Scene[]>(initial.storyboard.scenes);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [local, setLocal] = useState<string | null>(null);
  const [exportable, setExportable] = useState<boolean | null>(null);
  const [pending, run] = useTransition();

  const check = useMemo(() => storyboardSchema.safeParse({ scenes }), [scenes]);
  const [preview, setPreview] = useState<Storyboard>(initial.storyboard);
  useEffect(() => { if (check.success) setPreview(check.data); }, [check]);
  useEffect(() => { canExportMp4(format).then(setExportable).catch(() => setExportable(false)); }, [format]);
  const dirty = JSON.stringify({ title, format, scenes }) !== JSON.stringify({ title: animation.title, format: animation.format, scenes: animation.storyboard.scenes });

  // While the headless render runs, check every 15 seconds.
  useEffect(() => {
    if (animation.status !== "rendering") return;
    const timer = window.setInterval(() => { refreshAnimation({ id: animation.id }).then((a) => a && setAnimation(a)).catch(() => undefined); }, 15_000);
    return () => window.clearInterval(timer);
  }, [animation.status, animation.id]);

  const patch = (i: number, change: Partial<Scene>) => setScenes((all) => all.map((s, j) => (j === i ? ({ ...s, ...change } as Scene) : s)));
  const move = (i: number, by: number) => setScenes((all) => {
    const next = [...all];
    const [s] = next.splice(i, 1);
    next.splice(i + by, 0, s!);
    return next;
  });

  async function save(): Promise<AnimationView | null> {
    const r = await saveAnimation({ id: animation.id, title, format, storyboard: { scenes } });
    if (!r.ok) { setMessage({ ok: false, text: r.error }); return null; }
    setAnimation(r.animation);
    setScenes(r.animation.storyboard.scenes);
    setMessage({ ok: true, text: "Enregistré." });
    return r.animation;
  }

  return (
    <div className="mt-4 grid gap-6 md:grid-cols-[minmax(0,20rem)_1fr]">
      <div className="flex flex-col items-center gap-3 md:sticky md:top-4 md:self-start">
        <AnimationPlayer storyboard={preview} kit={kit} format={format} />
        {!check.success && <p className="w-full rounded bg-amber-50 px-2 py-1 text-xs text-amber-900">Aperçu figé : {check.error.issues[0]?.message}</p>}
        <div className="flex w-full flex-col gap-2">
          <button type="button" disabled={pending || !check.success || exportable === false} className={primary} onClick={() => run(async () => {
            setMessage(null);
            const saved = dirty ? await save() : animation;
            if (!saved) return;
            try {
              setProgress(0);
              const file = await exportMp4(saved.storyboard, kit, saved.format, setProgress);
              setLocal(URL.createObjectURL(file));
              await uploadMp4(saved.id, file);
              const fresh = await refreshAnimation({ id: saved.id });
              if (fresh) setAnimation(fresh);
              setMessage({ ok: true, text: "MP4 prêt et rangé avec l'animation." });
            } catch (error) {
              setMessage({ ok: false, text: `Export interrompu : ${error instanceof Error ? error.message : "erreur inconnue"}` });
            } finally {
              setProgress(null);
            }
          })}>
            <Film className="size-4" aria-hidden />{progress !== null ? `Export… ${Math.round(progress * 100)} %` : "Exporter en MP4 (ce navigateur)"}
          </button>
          {exportable === false && <p className="text-xs text-muted">Ce navigateur ne sait pas encoder la vidéo : ouvrez cette page dans Chrome ou Edge{headless ? ", ou lancez le rendu automatique" : ""}.</p>}
          {headless && (
            <button type="button" disabled={pending || !check.success || animation.status === "rendering"} className={ghost} onClick={() => run(async () => {
              setMessage(null);
              if (dirty && !(await save())) return;
              const r = await renderAnimation({ id: animation.id });
              setMessage(r.ok ? { ok: true, text: r.message } : { ok: false, text: r.error });
              const fresh = await refreshAnimation({ id: animation.id });
              if (fresh) setAnimation(fresh);
            })}>
              <Cloud className="size-4" aria-hidden />{animation.status === "rendering" ? "Rendu automatique en cours…" : "Rendu automatique (sans attendre ici)"}
            </button>
          )}
          {animation.ready && (
            <a href={`/admin/marketing/animations/${animation.id}/mp4?telecharger`} className={ghost}><Download className="size-4" aria-hidden />Télécharger le MP4</a>
          )}
          {local && !animation.ready && <a href={local} download={`animation-${animation.id}.mp4`} className={ghost}><Download className="size-4" aria-hidden />Télécharger ce MP4</a>}
          {animation.status === "failed" && animation.error && <p className="rounded bg-red-50 px-2 py-1 text-xs text-red-800">{animation.error}</p>}
          {message && <p className={`rounded px-2 py-1 text-xs ${message.ok ? "bg-accent-soft text-accent-ink" : "bg-red-50 text-red-800"}`}>{message.text}</p>}
          <p className="text-xs text-muted">Vidéo muette : ajoutez la musique dans TikTok ou CapCut. Les couleurs, les polices, la ligne de {kit.dots} points et la signature sont fixées par la charte ; seuls les textes changent.</p>
        </div>
      </div>

      <div className="flex min-w-0 flex-col gap-3">
        <div className="grid gap-2 sm:grid-cols-[1fr_17rem]">
          <label className="flex flex-col gap-1 text-sm font-semibold">Titre (pour vous)<input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} className={input} /></label>
          <label className="flex flex-col gap-1 text-sm font-semibold">Format
            <select value={format} onChange={(e) => setFormat(e.target.value as MotionFormat)} className={`${input} bg-white`}>
              {(Object.keys(MOTION_FORMATS) as MotionFormat[]).map((f) => <option key={f} value={f}>{MOTION_FORMATS[f].label}</option>)}
            </select></label>
        </div>
        <p className="text-sm text-muted">{scenes.length} scènes · {totalSeconds({ scenes })} s</p>
        <ol className="flex flex-col gap-3">
          {scenes.map((scene, i) => (
            <li key={i} className="rounded-xl border border-line bg-white p-3 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold">{i + 1}. {SCENE_LABEL[scene.type]}</span>
                <div className="flex items-center gap-1">
                  <label className="flex items-center gap-1 text-xs text-muted">Durée
                    <input type="number" min={2} max={6} step={0.5} value={scene.seconds} onChange={(e) => patch(i, { seconds: Number(e.target.value) })} className="w-16 rounded border border-line px-2 py-1 text-sm" /> s</label>
                  {scene.type !== "cta" && (
                    <>
                      <button type="button" disabled={i === 0} onClick={() => move(i, -1)} className="rounded p-1.5 hover:bg-slate-100 disabled:opacity-30" aria-label="Monter"><ArrowUp className="size-4" aria-hidden /></button>
                      <button type="button" disabled={i >= scenes.length - 2} onClick={() => move(i, 1)} className="rounded p-1.5 hover:bg-slate-100 disabled:opacity-30" aria-label="Descendre"><ArrowDown className="size-4" aria-hidden /></button>
                      <button type="button" onClick={() => setScenes((all) => all.filter((_, j) => j !== i))} className="rounded p-1.5 hover:bg-slate-100" aria-label="Supprimer la scène"><Trash2 className="size-4" aria-hidden /></button>
                    </>
                  )}
                </div>
              </div>
              <SceneFields scene={scene} onChange={(c) => patch(i, c)} />
            </li>
          ))}
        </ol>
        <div className="flex flex-wrap items-center gap-2">
          <select id="add-scene" defaultValue="hook" className={`${input} bg-white text-sm`} aria-label="Type de scène à ajouter">
            {(Object.keys(SCENE_TYPES) as SceneType[]).filter((t) => t !== "cta").map((t) => <option key={t} value={t}>{SCENE_LABEL[t]}</option>)}
          </select>
          <button type="button" className={ghost} onClick={() => {
            const type = (document.getElementById("add-scene") as HTMLSelectElement).value as SceneType;
            setScenes((all) => [...all.slice(0, -1), blank(type), ...all.slice(-1)]);
          }}><Plus className="size-4" aria-hidden />Ajouter une scène</button>
          <button type="button" disabled={pending || !dirty} className={primary} onClick={() => run(async () => { await save(); })}><Save className="size-4" aria-hidden />Enregistrer</button>
        </div>
        {!check.success && <p className="rounded bg-amber-50 px-2 py-1 text-sm text-amber-900">À corriger avant d&apos;enregistrer : {check.error.issues.map((x) => `${x.path.length ? `scène ${Number(x.path[1]) + 1}, ` : ""}${x.message}`).slice(0, 3).join(" · ")}</p>}
      </div>
    </div>
  );
}

function SceneFields({ scene, onChange }: { scene: Scene; onChange: (c: Partial<Scene>) => void }) {
  const field = (label: string, value: string, key: string, max: number) => (
    <label className="flex flex-col gap-1">{label}<input value={value} maxLength={max} onChange={(e) => onChange({ [key]: e.target.value } as Partial<Scene>)} className={input} /></label>
  );
  const area = (label: string, value: string[], key: string) => (
    <label className="flex flex-col gap-1">{label} (une par ligne, 2 à 4)<textarea rows={4} value={value.join("\n")} onChange={(e) => onChange({ [key]: lines(e.target.value) } as Partial<Scene>)} className={`${input} text-sm`} /></label>
  );
  return (
    <div className="mt-2 grid gap-2">
      {(scene.type === "hook" || scene.type === "statement") && <>{field("Texte", scene.text, "text", scene.type === "hook" ? 70 : 110)}{field("Mot ou chiffre en vert (tiré du texte)", scene.keyword, "keyword", 40)}</>}
      {scene.type === "figure" && <>{field("Chiffre (des faits uniquement)", scene.value, "value", 12)}{field("Légende", scene.label, "label", 70)}</>}
      {scene.type === "list" && <>{field("Titre", scene.title, "title", 45)}{area("Points", scene.items, "items")}</>}
      {scene.type === "product" && <>{field("Titre", scene.title, "title", 45)}{field("Titre de l'écran", scene.heading, "heading", 32)}{area("Lignes de l'écran", scene.rows, "rows")}{field("Bouton de l'écran", scene.button, "button", 22)}{field("Légende sous l'écran", scene.caption, "caption", 80)}</>}
      {scene.type === "cta" && <>{field("Phrase", scene.text, "text", 70)}{field("Bouton", scene.button, "button", 26)}{field("Adresse affichée", scene.url, "url", 48)}</>}
    </div>
  );
}
