"use client";

import { ArrowDown, ArrowUp, ChevronDown, ChevronRight, Clapperboard, Cloud, Copy, Download, Film, GalleryHorizontal, ImageIcon, Mic, Plus, Save, SearchCheck, Shuffle, Trash2, Undo2 } from "lucide-react";
import { useEffect, useMemo, useState, useTransition } from "react";

import { auditAnimationAction, generateSceneShots, makeAnimationVersions, refreshAnimation, renderAnimation, saveAnimation, voiceAnimation } from "@/app/admin/marketing/animations/actions";
import { narration, voiceDue, voiceUrl } from "@/lib/marketing/motion/voice";
import type { AuditResult } from "@/lib/marketing/motion/audit";
import { AnimationPlayer } from "@/components/admin/marketing/AnimationPlayer";
import { ClipLibrary, clipUrl, imageUrl } from "@/lib/marketing/motion/clips";
import { MUSIC, MUSIC_KEYS, type MusicKey } from "@/lib/marketing/motion/music";
import type { MotionKit } from "@/lib/marketing/motion/draw";
import { stagingWarnings } from "@/lib/marketing/motion/staging";
import { TRANSITIONS, TRANSITION_LABELS, CUT_TRANSITION, newSeed, type Transition } from "@/lib/marketing/motion/style";
import { exportCarousel } from "@/lib/marketing/motion/carousel";
import { saveSceneStill, sceneThumbnails } from "@/lib/marketing/motion/still";
import { canExportMp4, exportMp4, uploadMp4 } from "@/lib/marketing/motion/export";
import type { AnimationView, ClipView } from "@/lib/marketing/motion/server";
import { PRODUCT_SCENE_LABELS } from "@/lib/marketing/motion/product-scenes";
import { isFilm, notDrawnYet, undrawn } from "@/lib/marketing/motion/film";
import { CISSP_DOMAINS, CUT_KEYS, CUT_REASONS, type CutReason, FILM_LIMITS, MOTION_FORMATS, SCENE_MAX_SECONDS, SCENE_MIN_SECONDS, TONES, TONE_KEYS, type Tone, type MotionFormat, type Risk, SCENE_TYPES, TRENDS, TREND_LABEL, SHOT_MAX, clipIds, imageIds, type Scene, type AnySceneType, type SceneType, type Storyboard, storyboardSchema, totalSeconds } from "@/lib/marketing/motion/storyboard";

const SCENE_LABEL: Record<AnySceneType, string> = { hook: "Accroche", figure: "Chiffre", list: "Liste", product: "Écran du produit", statement: "Affirmation", steps: "Parcours en étapes", messages: "Messages / notifications", beforeafter: "Avant / après", riskmatrix: "Matrice des risques", chart: "Courbe", compare: "Comparaison", timeline: "Frise", decision: "Arbre de décision", domains: "Roue des 8 domaines (CISSP)", flow: "Flux / circuit", dashboard: "Tableau de bord automatique", inbox: "Boîte de réception qui se vide", shot: "Plan filmé (premier plan)", draft: "Brouillon à valider", cta: "Appel à l'action", free: "Scène libre (dessinée par Claude)", fan: "Cartes d'exercice (autre marque)", graph: "Graphe du scénario (autre marque)", topology: "Topologie (autre marque)", terminal: "Terminal (autre marque)", scoreboard: "Classement (autre marque)", story: "Couche scénario (autre marque)", lesson: "Fiche d'apprentissage (autre marque)", badge: "Badge (autre marque)", levels: "Niveaux (autre marque)", categories: "Catégories (autre marque)", split: "Deux vues (autre marque)", outro: "Clôture (autre marque)" };
const input = "rounded-lg border border-line px-3 py-2 text-base";
const ghost = "inline-flex items-center gap-1.5 rounded-lg border border-line bg-white px-3 py-2 text-sm font-semibold hover:border-ink disabled:opacity-50";
const primary = "inline-flex items-center gap-1.5 rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-white disabled:opacity-50";

function blank(type: SceneType): Scene {
  switch (type) {
    case "hook": return { type, seconds: 3, text: "Votre accroche", keyword: "" };
    case "free": return { type, seconds: 5, text: "Ce que l'animation montre", keyword: "", code: "" };
    case "statement": return { type, seconds: 3, text: "Votre affirmation", keyword: "" };
    case "figure": return { type, seconds: 3, value: "15 jours", label: "La légende du chiffre" };
    case "list": return { type, seconds: 4, title: "Le titre", items: ["Premier point", "Deuxième point"] };
    case "product": return { type, seconds: 4, title: "Le titre", caption: "Ce que la personne y trouve", heading: "Titre de l'écran", rows: ["Première ligne", "Deuxième ligne"], button: "Commencer" };
    case "steps": return { type, seconds: 4, title: "Le parcours", items: ["Première étape", "Deuxième étape", "Troisième étape"] };
    case "messages": return { type, seconds: 4, title: "Messages", items: ["Premier message", "Deuxième message"] };
    case "beforeafter": return { type, seconds: 4, title: "Le titre", items: ["Avant, point 1", "Avant, point 2"], rows: ["Après, point 1", "Après, point 2"] };
    case "riskmatrix": return { type, seconds: 5, title: "Quel risque traiter d'abord ?", cells: [{ label: "Premier risque", likelihood: 3, impact: 3 }, { label: "Deuxième risque", likelihood: 1, impact: 2 }], caption: "La décision, en une phrase" };
    case "chart": return { type, seconds: 4, title: "Le titre", items: ["Semaine 1", "Semaine 2", "Semaine 3", "Semaine 4"], trend: "up", caption: "Ce que la courbe montre" };
    case "compare": return { type, seconds: 4, title: "Le titre", label: "Seul", heading: "Avec méthode", items: ["Premier point", "Deuxième point"], rows: ["Premier point", "Deuxième point"] };
    case "timeline": return { type, seconds: 5, title: "Le titre", items: ["Premier moment", "Deuxième moment", "Troisième moment"], rows: ["Semaine 1", "Semaine 2", "Semaine 3"] };
    case "decision": return { type, seconds: 5, title: "La question à trancher ?", items: ["Option A", "Option B"], rows: ["Ce qui arrive avec A", "Ce qui arrive avec B"], answer: 1 };
    case "domains": return { type, seconds: 4, title: "Les 8 domaines du CISSP", answer: 1, caption: "Ce que ce domaine demande" };
    case "flow": return { type, seconds: 5, title: "Le circuit", items: ["Demande", "Vérification", "Réponse"], caption: "Ce que le circuit fait" };
    case "dashboard": return { type, seconds: 5, title: "Pilote automatique", items: ["Première tâche", "Deuxième tâche", "Troisième tâche"], caption: "Ce qui tourne seul" };
    case "inbox": return { type, seconds: 5, title: "Le titre", items: ["Premier message", "Deuxième message", "Troisième message"], caption: "Ce que cela change" };
    case "draft": return { type, seconds: 4, title: "Réponse préparée", text: "Bonjour, pourriez-vous nous renvoyer la pièce jointe ?", label: "À valider", caption: "" };
    case "shot": return { type, seconds: 2, caption: "", beat: { action: "Ce qui se passe à l'image", reveal: "" } };
    case "cta": return { type, seconds: 3, text: "Faites le premier pas", button: "Je commence", url: "" };
  }
}

const lines = (v: string) => v.split("\n").map((l) => l.trim()).filter(Boolean);

/**
 * The animation editor (Ben, 28/11): the preview, every scene's words, the
 * order of the scenes, then the MP4. Every action here is also open to an
 * agent through the MCP plug (tool « animations »).
 */
export function AnimationEditor({ initial, kit, headless, footage }: { initial: AnimationView; kit: MotionKit; headless: boolean; footage: boolean }) {
  const [animation, setAnimation] = useState(initial);
  const film = isFilm(animation.storyboard);
  const [title, setTitle] = useState(initial.title);
  const [format, setFormat] = useState<MotionFormat>(initial.format);
  const [music, setMusic] = useState<MusicKey>(initial.storyboard.music ?? "none");
  const [scenes, setScenes] = useState<Scene[]>(initial.storyboard.scenes);
  const [seed, setSeed] = useState<number | undefined>(initial.storyboard.seed);
  const [sfx, setSfx] = useState<boolean>(Boolean(initial.storyboard.sfx));
  const [concept, setConcept] = useState(initial.storyboard.concept);
  const [noVoice, setNoVoice] = useState<boolean>(Boolean(initial.storyboard.noVoice));
  const [withImages, setWithImages] = useState(true);
  const [subtitles, setSubtitles] = useState<boolean>(Boolean(initial.storyboard.subtitles));
  // « Audit et correction » (Ben, 11/12): the verdict, and the words before the correction, to undo it.
  const [audit, setAudit] = useState<AuditResult | null>(null);
  const [beforeAudit, setBeforeAudit] = useState<Scene[] | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string; links?: number[] } | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [local, setLocal] = useState<string | null>(null);
  const [exportable, setExportable] = useState<boolean | null>(null);
  const [pending, run] = useTransition();

  const check = useMemo(() => storyboardSchema.safeParse({ scenes, ...(music !== "none" ? { music } : {}), ...(seed !== undefined ? { seed } : {}), ...(sfx ? { sfx } : {}), ...(concept ? { concept } : {}), ...(noVoice ? { noVoice } : {}), ...(subtitles ? { subtitles } : {}) }), [scenes, music, seed, sfx, concept, noVoice, subtitles]);
  const [preview, setPreview] = useState<Storyboard>(initial.storyboard);
  useEffect(() => { if (check.success) setPreview(check.data); }, [check]);
  useEffect(() => { canExportMp4(format).then(setExportable).catch(() => setExportable(false)); }, [format]);
  const dirty = JSON.stringify({ title, format, music, seed, sfx, concept, noVoice, subtitles, scenes }) !== JSON.stringify({ title: animation.title, format: animation.format, music: animation.storyboard.music ?? "none", seed: animation.storyboard.seed, sfx: Boolean(animation.storyboard.sfx), concept: animation.storyboard.concept, noVoice: Boolean(animation.storyboard.noVoice), subtitles: Boolean(animation.storyboard.subtitles), scenes: animation.storyboard.scenes });

  // « Les deux »: the scenes' MiniMax clips, loaded as they become ready.
  const clips = useMemo(() => new ClipLibrary(clipUrl(initial.id), imageUrl(initial.id)), [initial.id]);
  useEffect(() => () => clips.dispose(), [clips]);
  const known = useMemo(() => new Map<number, ClipView>([...animation.available, ...animation.clips].map((c) => [c.id, c])), [animation]);
  const [, setLoaded] = useState(0);
  useEffect(() => {
    const ids = clipIds({ scenes }).filter((cid) => known.get(cid)?.ready && !clips.has(cid));
    if (ids.length) clips.load(ids).then(() => setLoaded((n) => n + 1)).catch(() => undefined);
    const stills = imageIds({ scenes }).filter((iid) => !clips.hasImage(iid));
    if (stills.length) clips.loadImages(stills).then(() => setLoaded((n) => n + 1)).catch(() => undefined);
  }, [scenes, known, clips]);
  // Before its drawings, a film only has words: shown or exported, they would pass for the former templates (Ben, 26/12).
  const missing = undrawn({ scenes });
  const waitsDrawing = notDrawnYet({ scenes });
  const nothingDrawn = missing.length === scenes.length;
  const waitingClips = clipIds({ scenes }).filter((cid) => !known.get(cid)?.ready || !clips.has(cid));
  const clipsPending = clipIds({ scenes }).some((cid) => { const c = known.get(cid); return !c || c.status === "queued" || c.status === "processing"; });

  // While the headless render runs, or MiniMax clips are being made, check every 15 seconds.
  useEffect(() => {
    if (animation.status !== "rendering" && !clipsPending && !animation.auto) return;
    const auto = animation.auto;
    const timer = window.setInterval(() => {
      refreshAnimation({ id: animation.id }).then((a) => {
        if (!a) return;
        setAnimation(a);
        // « Produire la vidéo finale »: the app may have left out a failed plan; the editor shows what is mounted.
        if (auto) setScenes(a.storyboard.scenes);
      }).catch(() => undefined);
    }, 15_000);
    return () => window.clearInterval(timer);
  }, [animation.status, animation.id, animation.auto, clipsPending]);

  const patch = (i: number, change: Partial<Scene>) => setScenes((all) => all.map((s, j) => (j === i ? ({ ...s, ...change } as Scene) : s)));
  // Each plan folds (Ben, 11/12): a long video stays easy to scan. Folded plans are kept by position.
  const [folded, setFolded] = useState<Set<number>>(() => new Set());
  const toggleFold = (i: number) => setFolded((f) => { const n = new Set(f); if (n.has(i)) n.delete(i); else n.add(i); return n; });
  const move = (i: number, by: number) => {
    setScenes((all) => {
      const next = [...all];
      const [s] = next.splice(i, 1);
      next.splice(i + by, 0, s!);
      return next;
    });
    setFolded((f) => { const n = new Set(f); const a = n.has(i), b = n.has(i + by); if (b) n.add(i); else n.delete(i); if (a) n.add(i + by); else n.delete(i + by); return n; });
  };
  const removeScene = (i: number) => {
    setScenes((all) => all.filter((_, j) => j !== i));
    setFolded((f) => new Set([...f].filter((j) => j !== i).map((j) => (j > i ? j - 1 : j))));
  };

  async function save(): Promise<AnimationView | null> {
    const r = await saveAnimation({ id: animation.id, title, format, storyboard: { scenes, ...(music !== "none" ? { music } : {}), ...(seed !== undefined ? { seed } : {}), ...(sfx ? { sfx } : {}), ...(concept ? { concept } : {}), ...(noVoice ? { noVoice } : {}), ...(subtitles ? { subtitles } : {}), ...(animation.storyboard.voice ? { voice: animation.storyboard.voice } : {}) } });
    if (!r.ok) { setMessage({ ok: false, text: r.error }); return null; }
    setAnimation(r.animation);
    setScenes(r.animation.storyboard.scenes);
    setSeed(r.animation.storyboard.seed);
    setSfx(Boolean(r.animation.storyboard.sfx));
    setConcept(r.animation.storyboard.concept);
    setNoVoice(Boolean(r.animation.storyboard.noVoice));
    setSubtitles(Boolean(r.animation.storyboard.subtitles));
    setBeforeAudit(null);
    const voice = r.animation.storyboard.voice;
    const reread = voice && voice.text !== animation.storyboard.voice?.text;
    setMessage({ ok: true, text: reread ? `Enregistré. Voix off lue (${Math.round(voice.seconds)} s) : écoutez l’aperçu.` : voiceDue(r.animation.storyboard) && footage ? "Enregistré, mais la voix off n’a pas pu être lue : « Réessayer la voix off »." : "Enregistré." });
    return r.animation;
  }

  return (
    <div className="mt-4 grid gap-6 md:grid-cols-[minmax(0,20rem)_1fr]">
      <div className="flex flex-col items-center gap-3 md:sticky md:top-4 md:self-start">
        {waitsDrawing && <p className="w-full rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">{waitsDrawing}</p>}
        {!nothingDrawn && <AnimationPlayer storyboard={animation.storyboard.voice && !noVoice ? { ...preview, voice: animation.storyboard.voice } : preview} kit={kit} format={format} clips={clips} voice={animation.storyboard.voice && !noVoice ? voiceUrl(animation.id) : undefined} />}
        <button type="button" disabled={Boolean(waitsDrawing)} className={`${ghost} w-full justify-center`} onClick={() => setSeed(newSeed())}><Shuffle className="size-4" aria-hidden />Changer de style (mêmes textes)</button>
        <button type="button" disabled={pending || Boolean(waitsDrawing)} className={`${ghost} w-full justify-center`} onClick={() => run(async () => {
          setMessage(null);
          if (dirty && !(await save())) return;
          const r = await makeAnimationVersions({ id: animation.id });
          setMessage(r.ok ? { ok: true, text: `2 autres versions créées, mêmes textes, styles différents : n° ${r.ids.join(" et ")}. Elles sont dans la bibliothèque, sous le post.`, links: r.ids } : { ok: false, text: r.error });
        })}><Copy className="size-4" aria-hidden />3 versions (2 copies dans d’autres styles)</button>
        {!check.success && <p className="w-full rounded bg-amber-50 px-2 py-1 text-xs text-amber-900">Aperçu figé : {check.error.issues[0]?.message}</p>}
        <div className="flex w-full flex-col gap-2">
          <button type="button" disabled={pending || !check.success || Boolean(waitsDrawing) || exportable === false || waitingClips.length > 0} className={primary} onClick={() => run(async () => {
            setMessage(null);
            const saved = dirty ? await save() : animation;
            if (!saved) return;
            try {
              setProgress(0);
              const { file, audio } = await exportMp4(saved.storyboard, kit, saved.format, setProgress, clips, saved.storyboard.voice ? voiceUrl(animation.id) : undefined);
              setLocal(URL.createObjectURL(file));
              await uploadMp4(saved.id, file);
              const fresh = await refreshAnimation({ id: saved.id });
              if (fresh) setAnimation(fresh);
              setMessage({ ok: true, text: audio === "opus" ? "MP4 prêt et rangé. Le son est au format Opus (ce navigateur ne sait pas faire l’AAC) : certains iPhone ne le liront pas ; le rendu automatique, lui, produit de l’AAC." : "MP4 prêt et rangé avec l'animation." });
            } catch (error) {
              setMessage({ ok: false, text: `Export interrompu : ${error instanceof Error ? error.message : "erreur inconnue"}` });
            } finally {
              setProgress(null);
            }
          })}>
            <Film className="size-4" aria-hidden />{progress !== null ? `Export… ${Math.round(progress * 100)} %` : "Exporter en MP4 (ce navigateur)"}
          </button>
          <button type="button" disabled={pending || !check.success || Boolean(waitsDrawing)} className={ghost} onClick={() => run(async () => {
            setMessage(null);
            try {
              const pdf = await exportCarousel(check.success ? check.data : preview, kit);
              const url = URL.createObjectURL(pdf);
              const a = document.createElement("a");
              a.href = url;
              a.download = `carrousel-${animation.id}.pdf`;
              a.click();
              window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
              setMessage({ ok: true, text: `Carrousel prêt : ${check.success ? check.data.scenes.length : preview.scenes.length} pages en 4:5. Sur LinkedIn : « Commencer un post » → « Ajouter un document », avec le texte du post (et son lien suivi). Puis, dans la bibliothèque, « Publié avec : Carrousel ».` });
            } catch (error) {
              setMessage({ ok: false, text: `Carrousel interrompu : ${error instanceof Error ? error.message : "erreur inconnue"}` });
            }
          })}>
            <GalleryHorizontal className="size-4" aria-hidden />Carrousel LinkedIn (PDF, une page par scène)
          </button>
          {animation.auto && <p className="rounded bg-accent-soft px-2 py-1.5 text-sm text-accent-ink">Production automatique en cours : voix, plans filmés utiles, dessins, puis montage. Le MP4 arrive ici tout seul ; vous pouvez fermer la page.</p>}
          {waitingClips.length > 0 && <p className="text-xs text-muted">Plans MiniMax en préparation (n° {waitingClips.join(", ")}) : l&apos;export s&apos;ouvre quand ils sont prêts, en 2 à 5 minutes. Vous pouvez quitter la page.</p>}
          {exportable === false && <p className="text-xs text-muted">Ce navigateur ne sait pas encoder la vidéo : ouvrez cette page dans Chrome ou Edge{headless ? ", ou lancez le rendu automatique" : ""}.</p>}
          {headless && (
            <button type="button" disabled={pending || !check.success || animation.status === "rendering" || clipsPending} className={ghost} onClick={() => run(async () => {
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
          {message && <p className={`rounded px-2 py-1 text-xs ${message.ok ? "bg-accent-soft text-accent-ink" : "bg-red-50 text-red-800"}`}>{message.text}{message.links?.map((l) => <a key={l} href={`/admin/marketing/animations/${l}`} className="ml-1.5 font-semibold underline">Ouvrir n° {l}</a>)}</p>}
          <p className="text-xs text-muted">{music === "none" && !sfx ? "Vidéo muette : choisissez une musique ou les bruitages, ou ajoutez le son dans TikTok ou CapCut." : "Son composé par l’application : libre de droits, à la durée exacte de la vidéo. Touchez le haut-parleur pour l’entendre."} Les couleurs, les polices, la ligne de {kit.dots} points et la signature sont fixées par la charte ; le fond, les transitions et la mise en scène changent d’une vidéo à l’autre.</p>
        </div>
      </div>

      <div className="flex min-w-0 flex-col gap-3">
        <div className="flex flex-col gap-2 rounded-xl border border-accent/30 bg-white p-3 text-sm">
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" disabled={pending || !check.success} className={primary} onClick={() => run(async () => {
              setMessage(null);
              if (!check.success) return;
              // The pictures too (rapport studio vidéo, piste 8): one small image per plan, drawn here.
              const stills = withImages && !waitsDrawing ? await sceneThumbnails(check.data, kit, format).catch(() => undefined) : undefined;
              const r = await auditAnimationAction({ id: animation.id, storyboard: check.data, ...(stills ? { stills } : {}) });
              if (!r.ok) { setMessage({ ok: false, text: r.error }); return; }
              setAudit(r.audit);
              if (r.audit.changed) { setBeforeAudit(scenes); setScenes(r.audit.storyboard.scenes); }
            })}><SearchCheck className="size-4" aria-hidden />{pending && !audit ? "ChatGPT relit la vidéo…" : "Audit et correction"}</button>
            {beforeAudit && <button type="button" className={ghost} onClick={() => { setScenes(beforeAudit); setBeforeAudit(null); }}><Undo2 className="size-4" aria-hidden />Annuler la correction</button>}
          </div>
          <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={withImages} onChange={(e) => setWithImages(e.target.checked)} className="size-4 accent-[#17B890]" />Regarder aussi les images des plans (lisibilité, accord avec la voix, plans qui se ressemblent)</label>
          {!audit && <p className="text-xs text-muted">ChatGPT note les textes sur 4 groupes de critères (accroche et clarté, valeur et démonstration, offre et appel à l’action, confiance et ton), avant et après sa correction, et réécrit les plans qui ne portent pas. Les plans et la mise en scène ne bougent pas ; rien n’est enregistré sans vous.</p>}
          {audit && (
            <div className="flex flex-col gap-2">
              <p className="flex flex-wrap items-baseline gap-x-2"><span className="text-muted">Note</span><b className="text-lg">{audit.before}/10</b>{audit.changed > 0 && <><span aria-hidden>→</span><b className="text-lg text-accent">{audit.after}/10</b><span className="text-xs text-muted">après correction</span></>}</p>
              {audit.verdict && <p className="text-sm">{audit.verdict}</p>}
              <table className="w-full text-xs">
                <thead><tr className="text-left text-muted"><th className="py-1 font-normal">Critères</th><th className="w-14 py-1 text-center font-normal">Avant</th>{audit.changed > 0 && <th className="w-14 py-1 text-center font-normal">Après</th>}</tr></thead>
                <tbody>
                  {audit.groups.map((g) => (
                    <tr key={g.key} className="border-t border-line align-top">
                      <td className="py-1.5 pr-2"><b>{g.label}</b>{g.note && <span className="block text-muted">{g.note}</span>}</td>
                      <td className={`py-1.5 text-center font-semibold ${g.before < 6 ? "text-red-700" : ""}`}>{g.before}</td>
                      {audit.changed > 0 && <td className={`py-1.5 text-center font-semibold ${g.after > g.before ? "text-accent" : ""}`}>{g.after}</td>}
                    </tr>
                  ))}
                </tbody>
              </table>
              {audit.changed > 0 ? (
                <div className="rounded bg-accent-soft px-2 py-1.5 text-xs text-accent-ink">
                  <p className="font-semibold">{audit.changed} plan{audit.changed > 1 ? "s" : ""} réécrit{audit.changed > 1 ? "s" : ""} dans l’éditeur, pas encore enregistré{audit.changed > 1 ? "s" : ""} : relisez, puis « Enregistrer » (la voix off sera relue) ou « Annuler la correction ».</p>
                  <ul className="mt-1 list-disc pl-4">{audit.plans.map((p) => <li key={p.index}>Plan {p.index + 1}{p.why && <> : {p.why}</>}</li>)}</ul>
                </div>
              ) : <p className="text-xs text-muted">Aucune correction nécessaire : les textes tiennent.</p>}
            </div>
          )}
        </div>
        <div className="grid gap-2 sm:grid-cols-[1fr_17rem]">
          <label className="flex flex-col gap-1 text-sm font-semibold sm:col-span-2">Titre (pour vous)<input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} className={input} /></label>
          <label className="flex flex-col gap-1 text-sm font-semibold">Musique (libre de droits, composée par l’application)
            <select value={music} onChange={(e) => setMusic(e.target.value as MusicKey)} className={`${input} bg-white`}>
              {MUSIC_KEYS.map((m) => <option key={m} value={m}>{MUSIC[m].label}</option>)}
            </select></label>
          <label className="flex items-center gap-2 text-sm font-semibold sm:col-span-2"><input type="checkbox" checked={sfx} onChange={(e) => setSfx(e.target.checked)} className="size-4 accent-[#17B890]" />Bruitages calés sur l’animation (souffle aux transitions, petit clic quand un point arrive, carillon à la révélation), sous la musique</label>
          <label className="flex flex-col gap-1 text-sm font-semibold">Format
            <select value={format} onChange={(e) => setFormat(e.target.value as MotionFormat)} className={`${input} bg-white`}>
              {(Object.keys(MOTION_FORMATS) as MotionFormat[]).map((f) => <option key={f} value={f}>{MOTION_FORMATS[f].label}</option>)}
            </select></label>
        </div>
        <div className="flex flex-col gap-1.5 rounded-xl border border-line bg-white p-3 text-sm">
          <p className="flex items-center gap-1.5 font-semibold"><Mic className="size-4" aria-hidden />Voix off</p>
          <label className="flex items-center gap-2"><input type="checkbox" checked={!noVoice} onChange={(e) => setNoVoice(!e.target.checked)} className="size-4 accent-[#17B890]" />Lue automatiquement par MiniMax, à chaque enregistrement des textes</label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={subtitles} onChange={(e) => setSubtitles(e.target.checked)} className="size-4 accent-[#17B890]" />Sous-titres incrustés, calés sur la voix (pour ceux qui regardent sans le son)</label>
          {noVoice ? <p className="text-xs text-muted">Sans voix off : la vidéo garde sa musique et ses bruitages.</p>
            : !footage ? <p className="text-xs text-muted">MiniMax n’est pas configuré : pas de voix off possible.</p>
            : animation.storyboard.voice && !voiceDue({ ...animation.storyboard, scenes }) ? <p className="text-xs text-accent-ink">Voix off prête ({Math.round(animation.storyboard.voice.seconds)} s) : elle s’entend dans l’aperçu et sera dans le MP4.</p>
            : <p className="text-xs text-muted">{dirty ? "Elle sera lue à l’enregistrement (quelques secondes)." : "Pas encore lue."}{!dirty && <button type="button" disabled={pending} className="ml-1.5 font-semibold text-accent underline" onClick={() => run(async () => {
                setMessage(null);
                const r = await voiceAnimation({ id: animation.id });
                if (!r.ok) { setMessage({ ok: false, text: r.error }); return; }
                if (r.animation) setAnimation(r.animation);
                setMessage({ ok: true, text: "Voix off lue : écoutez l’aperçu." });
              })}>Réessayer la voix off</button>}</p>}
          {!noVoice && check.success && narration(check.data) && (
            <details className="text-xs"><summary className="cursor-pointer text-muted">Texte lu</summary><p className="mt-1 whitespace-pre-line">{narration(check.data).replace(/<#[\d.]+#>/g, " … ")}</p></details>
          )}
          <p className="text-xs text-muted">Le texte lu vient de chaque plan (« Ce qu’il entend », ou ses textes à l’écran) : modifiez-le là, puis enregistrez.</p>
        </div>
        {concept && (
          <div className="grid gap-2 rounded-xl border border-line bg-white p-3 text-sm sm:grid-cols-[1fr_11rem]">
            <label className="flex flex-col gap-1 font-semibold">Mise en scène (l’idée en une phrase)<textarea rows={2} maxLength={200} value={concept.treatment} onChange={(e) => setConcept({ ...concept, treatment: e.target.value })} className={`${input} text-sm font-normal`} /></label>
            <label className="flex flex-col gap-1 font-semibold">Ton
              <select value={concept.tone} onChange={(e) => setConcept({ ...concept, tone: e.target.value as Tone })} className={`${input} bg-white`}>
                {TONE_KEYS.map((t) => <option key={t} value={t}>{TONES[t]}</option>)}
              </select></label>
          </div>
        )}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm text-muted">{scenes.length} plans · {totalSeconds({ scenes })} s</p>
          <button type="button" className="text-sm font-semibold text-accent underline-offset-2 hover:underline" onClick={() => setFolded(folded.size >= scenes.length ? new Set() : new Set(scenes.map((_, j) => j)))}>
            {folded.size >= scenes.length ? "Tout déplier" : "Tout replier"}
          </button>
        </div>
        {check.success && stagingWarnings(check.data).length > 0 && (
          <ul className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">
            <li className="font-semibold">Une information n’apparaît qu’une fois :</li>
            {stagingWarnings(check.data).map((w) => <li key={w}>{w}</li>)}
          </ul>
        )}
        <ol className="flex flex-col gap-3">
          {scenes.map((scene, i) => (
            <li key={i} className="min-w-0 rounded-xl border border-line bg-white p-3 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button type="button" onClick={() => toggleFold(i)} aria-expanded={!folded.has(i)} className="flex min-w-0 flex-1 items-center gap-1.5 text-left">
                  {folded.has(i) ? <ChevronRight className="size-4 shrink-0" aria-hidden /> : <ChevronDown className="size-4 shrink-0" aria-hidden />}
                  <span className="font-semibold">{i + 1}. {SCENE_LABEL[scene.type]}</span>
                  {folded.has(i) && <span className="min-w-0 truncate text-xs text-muted">{sceneSummary(scene)}</span>}
                </button>
                <div className="flex items-center gap-1">
                  <label className="flex items-center gap-1 text-xs text-muted">Durée
                    <input type="number" min={SCENE_MIN_SECONDS} max={SCENE_MAX_SECONDS} step={0.5} value={scene.seconds} onChange={(e) => patch(i, { seconds: Number(e.target.value) })} className="w-16 rounded border border-line px-2 py-1 text-sm" /> s</label>
                  {scene.type !== "cta" && (
                    <>
                      <button type="button" disabled={i === 0} onClick={() => move(i, -1)} className="rounded p-1.5 hover:bg-slate-100 disabled:opacity-30" aria-label="Monter"><ArrowUp className="size-4" aria-hidden /></button>
                      <button type="button" disabled={i >= scenes.length - 2} onClick={() => move(i, 1)} className="rounded p-1.5 hover:bg-slate-100 disabled:opacity-30" aria-label="Descendre"><ArrowDown className="size-4" aria-hidden /></button>
                      <button type="button" onClick={() => removeScene(i)} className="rounded p-1.5 hover:bg-slate-100" aria-label="Supprimer la scène"><Trash2 className="size-4" aria-hidden /></button>
                    </>
                  )}
                </div>
              </div>
              {!folded.has(i) && <>
              <SceneFields scene={scene} onChange={(c) => patch(i, c)} />
              <SceneStaging scene={scene} previous={i > 0 ? scenes[i - 1] : undefined} last={i === scenes.length - 1} onChange={(c) => patch(i, c)} />
              {animation.postId && check.success && scene.type !== "shot" && !missing.includes(i) && (
                <button type="button" disabled={pending} className={`${ghost} mt-2`} onClick={() => run(async () => {
                  setMessage(null);
                  try {
                    const { imageId } = await saveSceneStill(animation.id, check.data, kit, format, i);
                    setMessage({ ok: true, text: `Scène ${i + 1} gardée comme visuel du post (n° ${imageId}) : à programmer ou publier sur LinkedIn depuis la bibliothèque, comme une photo.` });
                  } catch (error) {
                    setMessage({ ok: false, text: `Visuel non enregistré : ${error instanceof Error ? error.message : "erreur inconnue"}` });
                  }
                })}><ImageIcon className="size-4" aria-hidden />Visuel du post (cette scène, image fixe)</button>
              )}
              {(footage || scene.type === "shot") && scene.type !== "cta" && (
                <SceneBackground scene={scene} known={known} available={animation.available} busy={pending} onChange={(c) => patch(i, c)} onGenerate={() => run(async () => {
                  setMessage(null);
                  if (dirty && !(await save())) return;
                  const r = await generateSceneShots({ id: animation.id, scenes: [i] });
                  if (!r.ok) { setMessage({ ok: false, text: r.error }); return; }
                  if (r.animation) { setAnimation(r.animation); setScenes(r.animation.storyboard.scenes); }
                  setMessage({ ok: true, text: r.message });
                })} />
              )}
              </>}
            </li>
          ))}
        </ol>
        <div className="flex flex-wrap items-center gap-2">
          {!film && <select id="add-scene" defaultValue="hook" className={`${input} bg-white text-sm`} aria-label="Type de scène à ajouter">
            {(Object.keys(SCENE_TYPES) as SceneType[]).filter((t) => t !== "cta").map((t) => <option key={t} value={t}>{SCENE_LABEL[t]}</option>)}
          </select>}
          <button type="button" className={ghost} onClick={() => {
            // A video drawn by Claude only takes plans that Claude draws.
            const plan: Scene = film ? { type: "free", full: true, seconds: 5, text: "Les mots à l’écran", keyword: "", code: "" } : blank((document.getElementById("add-scene") as HTMLSelectElement).value as SceneType);
            setScenes((all) => [...all.slice(0, -1), plan, ...all.slice(-1)]);
            // The new plan goes before the call to action, which moves down one place (folded or not).
            setFolded((f) => new Set([...f].map((j) => (j === scenes.length - 1 ? j + 1 : j))));
          }}><Plus className="size-4" aria-hidden />{film ? "Ajouter un plan dessiné par Claude" : "Ajouter une scène"}</button>
          <button type="button" disabled={pending || !dirty} className={primary} onClick={() => run(async () => { await save(); })}><Save className="size-4" aria-hidden />Enregistrer</button>
        </div>
        {!check.success && <p className="rounded bg-amber-50 px-2 py-1 text-sm text-amber-900">À corriger avant d&apos;enregistrer : {check.error.issues.map((x) => `${x.path.length ? `scène ${Number(x.path[1]) + 1}, ` : ""}${x.message}`).slice(0, 3).join(" · ")}</p>}
      </div>
    </div>
  );
}

const CLIP_STATUS: Record<string, string> = { queued: "en file d'attente", processing: "en cours", done: "prêt", failed: "échec" };

/** « Les deux »: the scene's background, a MiniMax clip or the brand colour, and the shot to generate. */
function SceneBackground({ scene, known, available, busy, onChange, onGenerate }: { scene: Scene; known: Map<number, ClipView>; available: ClipView[]; busy: boolean; onChange: (c: Partial<Scene>) => void; onGenerate: () => void }) {
  const current = scene.clip ? known.get(scene.clip) : undefined;
  return (
    <div className="mt-3 grid min-w-0 gap-2 rounded-lg bg-slate-50 p-2.5">
      <label className="flex min-w-0 flex-col gap-1"><span className="flex items-center gap-1.5 font-semibold"><Clapperboard className="size-4" aria-hidden />{scene.type === "shot" ? "Plan filmé (plein écran)" : "Fond de la scène"}</span>
        <select value={scene.clip ?? ""} onChange={(e) => onChange({ clip: e.target.value ? Number(e.target.value) : null })} className={`${input} w-full min-w-0 bg-white`}>
          <option value="">{scene.type === "shot" ? "Pas encore de plan (cadre « plan filmé à générer »)" : "Fond de la marque (bleu nuit)"}</option>
          {scene.clip && !available.some((c) => c.id === scene.clip) && <option value={scene.clip}>Plan n° {scene.clip} ({CLIP_STATUS[current?.status ?? "queued"] ?? current?.status})</option>}
          {available.map((c) => <option key={c.id} value={c.id}>Plan MiniMax n° {c.id} · {c.prompt.slice(0, 50)}</option>)}
        </select></label>
      {current?.status === "failed" && <p className="text-xs text-red-800">{current.error ?? "MiniMax n'a pas pu générer ce plan."}</p>}
      <label className="flex min-w-0 flex-col gap-1">Plan à générer (anglais : qui, quoi, où, mouvement de caméra entre crochets)
        <textarea rows={2} maxLength={SHOT_MAX} value={scene.shot ?? ""} onChange={(e) => onChange({ shot: e.target.value })} className={`${input} font-mono text-xs`} /></label>
      <button type="button" disabled={busy || !scene.shot?.trim()} onClick={onGenerate} className={`${ghost} justify-center text-left`}><Clapperboard className="size-4" aria-hidden />Générer ce plan (6 s, facturé par MiniMax)</button>
    </div>
  );
}

function SceneFields({ scene, onChange }: { scene: Scene; onChange: (c: Partial<Scene>) => void }) {
  const field = (label: string, value: string, key: string, max: number) => (
    <label className="flex flex-col gap-1">{label}<input value={value} maxLength={max} onChange={(e) => onChange({ [key]: e.target.value } as Partial<Scene>)} className={input} /></label>
  );
  const area = (label: string, value: string[], key: string, range = "2 à 4") => (
    <label className="flex flex-col gap-1">{label} (une par ligne, {range})<textarea rows={4} value={value.join("\n")} onChange={(e) => onChange({ [key]: lines(e.target.value) } as Partial<Scene>)} className={`${input} text-sm`} /></label>
  );
  const pick = (label: string, value: string, options: Array<[string, string]>, onPick: (v: string) => void) => (
    <label className="flex flex-col gap-1">{label}
      <select value={value} onChange={(e) => onPick(e.target.value)} className={`${input} bg-white`}>
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select></label>
  );
  return (
    <div className="mt-2 grid gap-2">
      {(scene.type === "hook" || scene.type === "statement") && <>{field("Texte", scene.text, "text", scene.type === "hook" ? 70 : 110)}{field("Mot ou chiffre en vert (tiré du texte)", scene.keyword, "keyword", 40)}</>}
      {scene.type === "free" && <>{field("Texte à l'écran (le plan est redessiné s'il change)", scene.text, "text", FILM_LIMITS.screen)}{field("Mot fort (tiré du texte)", scene.keyword, "keyword", 40)}</>}
      {scene.type === "figure" && <>{field("Chiffre (des faits uniquement)", scene.value, "value", 12)}{field("Légende", scene.label, "label", 70)}</>}
      {scene.type === "list" && <>{field("Titre", scene.title, "title", 45)}{area("Points", scene.items, "items")}</>}
      {scene.type === "product" && <>{field("Titre", scene.title, "title", 45)}{field("Titre de l'écran", scene.heading, "heading", 32)}{area("Lignes de l'écran", scene.rows, "rows")}{field("Bouton de l'écran", scene.button, "button", 22)}{field("Légende sous l'écran", scene.caption, "caption", 80)}</>}
      {scene.type === "steps" && <>{field("Titre", scene.title, "title", 45)}{area("Étapes", scene.items, "items", "3 à 5")}</>}
      {scene.type === "messages" && <>{field("En-tête (qui écrit, ou l'application)", scene.title, "title", 32)}{area("Messages", scene.items, "items")}</>}
      {scene.type === "beforeafter" && <>{field("Titre", scene.title, "title", 45)}{area("Avant", scene.items, "items", "2 ou 3")}{area("Après", scene.rows, "rows", "2 ou 3")}</>}
      {scene.type === "riskmatrix" && <>{field("Titre", scene.title, "title", 45)}<RiskFields cells={scene.cells} onChange={(cells) => onChange({ cells } as Partial<Scene>)} />{field("Décision (légende)", scene.caption, "caption", 80)}</>}
      {scene.type === "chart" && <>{field("Titre", scene.title, "title", 45)}{area("Repères de l'axe du temps", scene.items, "items", "3 à 6")}{pick("Tendance (aucune valeur affichée)", scene.trend, TRENDS.map((t) => [t, TREND_LABEL[t]]), (v) => onChange({ trend: v } as Partial<Scene>))}{field("Légende", scene.caption, "caption", 80)}</>}
      {scene.type === "compare" && <>{field("Titre", scene.title, "title", 45)}{field("En-tête de gauche", scene.label, "label", 24)}{area("Colonne de gauche", scene.items, "items")}{field("En-tête de droite (en vert)", scene.heading, "heading", 24)}{area("Colonne de droite", scene.rows, "rows")}</>}
      {scene.type === "timeline" && <>{field("Titre", scene.title, "title", 45)}{area("Moments", scene.items, "items", "3 à 5")}{area("Repères dans le temps, dans le même ordre", scene.rows, "rows", "3 à 5")}</>}
      {scene.type === "decision" && <>{field("La question", scene.title, "title", 70)}{area("Options", scene.items, "items", "2 ou 3")}{area("Conséquence de chaque option, dans le même ordre", scene.rows, "rows", "2 ou 3")}{pick("Bonne option", String(scene.answer), scene.items.map((o, i) => [String(i + 1), `${i + 1}. ${o}`]), (v) => onChange({ answer: Number(v) } as Partial<Scene>))}</>}
      {scene.type === "domains" && <>{field("Titre", scene.title, "title", 45)}{pick("Domaine mis en lumière", String(scene.answer), CISSP_DOMAINS.map((d, i) => [String(i + 1), `${i + 1}. ${d}`]), (v) => onChange({ answer: Number(v) } as Partial<Scene>))}{field("Légende", scene.caption, "caption", 80)}</>}
      {scene.type === "flow" && <>{field("Titre", scene.title, "title", 45)}{area("Étapes parcourues", scene.items, "items", "3 à 5")}{field("Légende", scene.caption, "caption", 80)}</>}
      {scene.type === "dashboard" && <>{field("Nom de l'outil", scene.title, "title", 32)}{area("Tâches", scene.items, "items", "3 ou 4")}{field("Légende", scene.caption, "caption", 80)}</>}
      {scene.type === "inbox" && <>{field("Titre", scene.title, "title", 45)}{area("Objets des messages", scene.items, "items", "3 à 5")}{field("Légende", scene.caption, "caption", 80)}</>}
      {scene.type === "draft" && <>{field("De quoi il s’agit (titre)", scene.title, "title", 45)}<label className="flex flex-col gap-1">Le brouillon (une seule réponse, lisible)<textarea rows={3} maxLength={160} value={scene.text} onChange={(e) => onChange({ text: e.target.value } as Partial<Scene>)} className={`${input} text-sm`} /></label>{field("État (badge, ex. « À valider »)", scene.label, "label", 24)}{field("Légende (facultative)", scene.caption, "caption", 80)}</>}
      {scene.type === "shot" && <>{field("Ligne à l’écran pendant le plan (facultatif, 60 caractères)", scene.caption, "caption", 60)}<p className="text-xs text-muted">Le plan filmé occupe tout l’écran. Choisissez son plan MiniMax ou décrivez-le ci-dessous ; sans plan, l’aperçu montre un cadre « plan à générer ».</p></>}
      {scene.type === "cta" && <>{field("Phrase", scene.text, "text", FILM_LIMITS.end)}{field("Bouton", scene.button, "button", FILM_LIMITS.button)}{field("Adresse affichée", scene.url, "url", 48)}</>}
      {scene.type in PRODUCT_LABELS && <p className="text-xs text-muted">Scène produit d’une autre marque : ses textes se modifient par l’outil MCP (mission de production).</p>}
    </div>
  );
}

const LEVELS = ["", "Faible", "Moyen", "Élevé"];
const PRODUCT_LABELS = PRODUCT_SCENE_LABELS;

/** The risks on the matrix: a name, a likelihood and an impact, 1 to 3 risks. */
function RiskFields({ cells, onChange }: { cells: Risk[]; onChange: (cells: Risk[]) => void }) {
  const set = (i: number, change: Partial<Risk>) => onChange(cells.map((c, j) => (j === i ? { ...c, ...change } : c)));
  const level = (label: string, value: number, onPick: (v: number) => void) => (
    <label className="flex flex-col gap-0.5 text-xs">{label}
      <select value={value} onChange={(e) => onPick(Number(e.target.value))} className="rounded border border-line bg-white px-2 py-1.5 text-sm">
        {[1, 2, 3].map((v) => <option key={v} value={v}>{LEVELS[v]}</option>)}
      </select></label>
  );
  return (
    <fieldset className="grid gap-2">
      <legend className="mb-1">Risques (1 à 3 ; le plus élevé est mis en avant)</legend>
      {cells.map((c, i) => (
        <div key={i} className="grid grid-cols-[minmax(0,1fr)_auto_auto_auto] items-end gap-1.5">
          <label className="flex min-w-0 flex-col gap-0.5 text-xs">Risque {i + 1}<input value={c.label} maxLength={24} onChange={(e) => set(i, { label: e.target.value })} className="min-w-0 rounded border border-line px-2 py-1.5 text-sm" /></label>
          {level("Probabilité", c.likelihood, (v) => set(i, { likelihood: v }))}
          {level("Impact", c.impact, (v) => set(i, { impact: v }))}
          <button type="button" disabled={cells.length <= 1} onClick={() => onChange(cells.filter((_, j) => j !== i))} className="rounded p-1.5 hover:bg-slate-100 disabled:opacity-30" aria-label="Retirer ce risque"><Trash2 className="size-4" aria-hidden /></button>
        </div>
      ))}
      {cells.length < 3 && <button type="button" onClick={() => onChange([...cells, { label: "Nouveau risque", likelihood: 2, impact: 2 }])} className="justify-self-start text-xs font-semibold text-accent-ink underline">Ajouter un risque</button>}
    </fieldset>
  );
}

/**
 * The staging of a plan (Ben, 10/12): what happens, what the viewer
 * discovers, what they hear, and why we cut there. The cut reason picks the
 * next plan's transition, unless Ben sets one by hand.
 */
function SceneStaging({ scene, previous, last, onChange }: { scene: Scene; previous?: Scene; last: boolean; onChange: (c: Partial<Scene>) => void }) {
  const beat = scene.beat ?? { action: "", reveal: "" };
  const audio = scene.audio;
  const setBeat = (c: Partial<NonNullable<Scene["beat"]>>) => onChange({ beat: { ...beat, ...c } } as Partial<Scene>);
  const inherited = previous?.beat?.cut ? CUT_TRANSITION[previous.beat.cut] : null;
  return (
    <details className="mt-2 rounded-lg bg-slate-50 p-2.5" open={Boolean(scene.beat || scene.audio)}>
      <summary className="cursor-pointer font-semibold">Mise en scène de ce plan</summary>
      <div className="mt-2 grid gap-2">
        <label className="flex flex-col gap-1">Ce qu’on doit voir à ce moment, et pourquoi<textarea rows={2} maxLength={600} value={beat.see ?? ""} onChange={(e) => setBeat({ see: e.target.value || undefined })} className={`${input} text-sm`} placeholder="L’intention de l’image, écrite par le réalisateur" /></label>
        <label className="flex flex-col gap-1">Ce qui se passe à l’image<textarea rows={2} maxLength={200} value={beat.action} onChange={(e) => setBeat({ action: e.target.value })} className={`${input} text-sm`} /></label>
        <label className="flex flex-col gap-1">Ce que le spectateur découvre<input maxLength={160} value={beat.reveal} onChange={(e) => setBeat({ reveal: e.target.value })} className={input} /></label>
        <label className="flex flex-col gap-1">Ce qu’il entend (la phrase de la voix sur ce plan)
          <input maxLength={FILM_LIMITS.line} disabled={audio?.silence} value={audio?.line ?? ""} onChange={(e) => onChange({ audio: { line: e.target.value, silence: false } } as Partial<Scene>)} className={`${input} disabled:bg-slate-100`} placeholder="Vide : la voix lit le texte à l’écran" /></label>
        <label className="flex items-center gap-2"><input type="checkbox" checked={Boolean(audio?.silence)} onChange={(e) => onChange({ audio: { line: e.target.checked ? "" : audio?.line ?? "", silence: e.target.checked } } as Partial<Scene>)} className="size-4 accent-[#17B890]" />Temps sans voix : la voix se tait, la musique baisse, aucun bruitage</label>
        <div className="grid gap-2 sm:grid-cols-2">
          {!last && (
            <label className="flex flex-col gap-1">On coupe à la fin de ce plan pour…
              <select value={beat.cut ?? ""} onChange={(e) => setBeat({ cut: (e.target.value || undefined) as CutReason | undefined })} className={`${input} bg-white`}>
                <option value="">— (sans raison précise)</option>
                {CUT_KEYS.map((c) => <option key={c} value={c}>{CUT_REASONS[c]}</option>)}
              </select></label>
          )}
          <label className="flex flex-col gap-1">Entrée de ce plan
            <select value={scene.transition ?? ""} onChange={(e) => onChange({ transition: (e.target.value || undefined) as Transition | undefined } as Partial<Scene>)} className={`${input} bg-white`}>
              <option value="">{inherited ? `Auto : ${TRANSITION_LABELS[inherited]} (d’après la coupe précédente)` : "Auto (style de la vidéo)"}</option>
              {TRANSITIONS.map((t) => <option key={t} value={t}>{TRANSITION_LABELS[t]}</option>)}
            </select></label>
        </div>
      </div>
    </details>
  );
}

/** A folded plan's one line: its first words on screen, or what happens in it. */
function sceneSummary(scene: Scene): string {
  const s = scene as Record<string, unknown>;
  const first = [s.text, s.title, s.caption, s.value, scene.beat?.action, scene.audio?.line].find((v) => typeof v === "string" && v.trim());
  return `${(first as string | undefined) ?? ""}${scene.clip ? ` · plan n° ${scene.clip}` : ""}`;
}
