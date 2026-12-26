import { BarChart3, BookMarked, CalendarDays, Lightbulb, Megaphone, Sparkles, Trash2, Users } from "lucide-react";
import Link from "next/link";

import { SubmitButton } from "@/components/admin/SubmitButton";
import { Studio } from "@/components/admin/marketing/Studio";
import { MarketingWorkspace } from "@/components/admin/marketing/MarketingWorkspace";
import { detailGrid, workspacePanel, workspaceAside } from "@/components/admin/marketing/workspace-layout";
import { PostEditor } from "@/components/admin/marketing/PostEditor";
import { FollowupRow } from "@/components/admin/marketing/FollowupRow";
import { AnimationPanel } from "@/components/admin/marketing/AnimationPanel";
import { treatmentsOf } from "@/lib/marketing/motion/staging";
import { ImagePanel } from "@/components/admin/marketing/ImagePanel";
import { LinkedinPublish } from "@/components/admin/marketing/LinkedinPublish";
import { VideoPanel } from "@/components/admin/marketing/VideoPanel";
import { WriterPicker } from "@/components/admin/marketing/WriterPicker";
import { loadWriterSettings } from "@/lib/ai/writer";
import { examBootEnabled } from "@/lib/examboot/client";
import { expiryNotes } from "@/lib/studio/media-retention-server";
import { cockpit, cohortFacts, followupSegments, libraryWithResults, marketingCohorts, postResults, recentPosts } from "@/lib/marketing/data";
import { MEDIA, type Media } from "@/lib/marketing/attribution";
import { WhatWorks } from "@/components/admin/marketing/WhatWorks";
import { MediaPicker } from "@/components/admin/marketing/MediaPicker";
import { CohortPicker } from "@/components/admin/CohortPicker";
import { Tabs, pickTab } from "@/components/admin/Tabs";
import { CANVAS, defaultKeyword } from "@/lib/marketing/brand";
import { splitHeadline } from "@/lib/marketing/headline";
import { formatForChannel } from "@/lib/marketing/motion/storyboard";
import { headlessRenderEnabled } from "@/lib/marketing/motion/server";
import { ALL_DESTINATIONS, ALL_PILLARS, CHANNELS, FORMATS, MIN_SAMPLE_FOR_STATS, destinationsFor, editorialBalance, marketingKind, pillarOf } from "@/lib/marketing/plan";
import { linkedinStatus } from "@/lib/linkedin";
import { minimaxEnabled } from "@/lib/minimax";
import { imageGeneratorReady, loadImageGenerator } from "@/lib/media/image-generator";
import { ImageGeneratorPicker } from "@/components/admin/marketing/ImageGeneratorPicker";
import { loadMarketingSettings } from "@/lib/marketing/settings";
import { activePillars, loadEditorial } from "@/lib/marketing/editorial";
import { PROGRAMS } from "@/lib/programs";
import { SCHEDULABLE_CHANNELS } from "@/lib/marketing/schedule";
import { loadPublisher } from "@/lib/publishing/publisher";
import { RESCHEDULE_PREFIX, spgLine } from "@/lib/publishing/spg-post-state";

import { deletePost, saveTestThreshold, schedulePost, togglePublished, unschedulePost } from "./actions";

export const dynamic = "force-dynamic";
// The studio's web search can take a minute or two.
export const maxDuration = 300;

/** Cohort marketing (Ben, 28/09): where the cohort stands, content to publish, people to follow up. */
const TABS = ["cohorte", "creer", "publications", "relances"] as const;
type MarketingTab = (typeof TABS)[number];

export default async function MarketingPage({ searchParams }: { searchParams: Promise<{ cohorte?: string; onglet?: string; erreur?: string }> }) {
  const { cohorte, onglet, erreur } = await searchParams;
  const tab: MarketingTab = pickTab(TABS, onglet);
  const cohorts = await marketingCohorts();
  const selected = cohorts.find((c) => String(c.id) === cohorte) ?? cohorts.find((c) => c.status === "open") ?? cohorts[0];

  if (!selected) {
    return (
      <main className="mx-auto w-full max-w-3xl flex-1 px-5 py-8">
        <Link href="/admin" className="text-sm text-muted">← Aujourd&apos;hui</Link>
        <h1 className="mt-3 flex items-center gap-2 text-2xl font-bold"><Megaphone className="size-6 text-accent" aria-hidden />Marketing</h1>
        <p className="mt-3 text-muted">Aucune cohorte à venir. <Link href="/admin/cohortes" className="underline">Créez une cohorte</Link> pour préparer sa promotion.</p>
      </main>
    );
  }

  const [facts, settings, writer, imageGenerator] = await Promise.all([cohortFacts(selected.id), loadMarketingSettings(), loadWriterSettings(), loadImageGenerator()]);
  if (!facts) return null;
  const threshold = settings.testThreshold;
  const kind = marketingKind(facts.program);
  const ia = kind === "ia";
  // The practice test belongs to the certifications; an IA entry never shows it.
  const testOn = examBootEnabled() && !ia;
  const line = await loadEditorial(kind);
  const pillars = activePillars(line);
  const label = (k: string) => line.pillars[k]?.label ?? ALL_PILLARS[k as keyof typeof ALL_PILLARS]?.label ?? k;
  const destinations = destinationsFor(kind);
  // Only the open tab's data is read: the page stays quick however much it holds.
  const onPublications = tab === "publications";
  const [cp, segments, library, recent, linkedin, results, publisher] = await Promise.all([
    tab === "cohorte" ? cockpit(facts, threshold) : null,
    tab === "relances" ? followupSegments(facts.program, threshold) : null,
    onPublications ? libraryWithResults(facts.id) : null,
    onPublications ? recentPosts(new Date(), kind) : null,
    onPublications ? linkedinStatus() : null,
    onPublications ? postResults(kind) : null,
    loadPublisher().then((s) => s.publisher),
  ]);
  const byEbos = publisher === "ebos";
  const expiry = library ? await expiryNotes() : () => null;
  const balance = recent ? editorialBalance(recent, kind, line.pillars) : null;
  const tabHref = (t: MarketingTab) => `/admin/marketing?cohorte=${selected.id}${t === "cohorte" ? "" : `&onglet=${t}`}`;
  const fmt = (d: Date) => d.toLocaleDateString("fr-FR", { day: "numeric", month: "long", timeZone: "UTC" });

  return (
    <main className={`mx-auto w-full flex-1 px-4 py-8 sm:px-5 ${tab === "cohorte" ? "max-w-3xl" : "max-w-[1700px]"}`}>
      <Link href="/admin" className="text-sm text-muted">← Aujourd&apos;hui</Link>
      <h1 className="mt-3 flex items-center gap-2 text-2xl font-bold"><Megaphone className="size-6 text-accent" aria-hidden />{ia ? "Marketing du Bâtisseur IA" : "Marketing de la cohorte"}</h1>
      <Link href={`/admin/marketing/calendrier?cohorte=${selected.id}`} className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-line bg-white px-3 py-1.5 text-sm font-semibold"><CalendarDays className="size-4 text-accent" aria-hidden />Calendrier de communication</Link>

      <CohortPicker cohorts={cohorts.map((c) => ({ id: c.id, name: c.name, group: PROGRAMS[c.program].name.split(" ")[0] }))} selected={selected.id} href={`/admin/marketing?cohorte=__ID__${tab === "cohorte" ? "" : `&onglet=${tab}`}`} />

      <Tabs
        label="Marketing"
        active={tab}
        tabs={[
          { key: "cohorte", label: ia ? "L’entrée" : "Cohorte", href: tabHref("cohorte") },
          { key: "creer", label: "Créer", href: tabHref("creer") },
          { key: "publications", label: "Publications", href: tabHref("publications") },
          { key: "relances", label: "Relances", href: tabHref("relances") },
        ]}
      />

      {/* 1. Cockpit */}
      {tab === "cohorte" && cp && (<section className="mt-5 rounded-xl border border-line bg-white p-4">
        <h2 className={h2}><BarChart3 className="size-4 text-accent" aria-hidden />{ia ? "Où en est l’entrée" : "Où en est la cohorte"}</h2>
        <p className="mt-2 text-sm text-muted">{facts.name} · démarre le {fmt(facts.startsAt)} · admissions jusqu&apos;au {fmt(facts.admissionClosesAt)}</p>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Kpi value={`${facts.paid}/${facts.capacity}`} label="places payées" />
          <Kpi value={String(facts.pace.remaining)} label={`libres${facts.held ? ` (${facts.held} tenue${facts.held > 1 ? "s" : ""})` : ""}`} />
          <Kpi value={String(facts.pace.daysLeft)} label="jours avant clôture" />
          <Kpi value={String(cp.paid30)} label="inscriptions en 30 j" />
        </div>
        <p className="mt-3 rounded-lg bg-accent-soft px-3 py-2 text-sm font-semibold text-accent-ink">{facts.pace.label}</p>
        <p className="mt-3 text-sm text-muted">
          {ia
            ? `30 derniers jours : ${cp.scans30} diagnostic${cp.scans30 > 1 ? "s" : ""} d’automatisation (${cp.scans7} cette semaine) → ${cp.paid30} inscription${cp.paid30 > 1 ? "s" : ""} payée${cp.paid30 > 1 ? "s" : ""} au Bâtisseur IA.`
            : `30 derniers jours : ${testOn ? `${cp.tests30} tests d’entraînement faits → ` : ""}${cp.scans30} analyses de profil (${cp.scans7} cette semaine) → ${cp.calls30} appels réservés → ${cp.paid30} inscriptions payées.`}
        </p>
        {testOn && (
          <p className="mt-1 text-sm text-muted">
            {cp.testStats
              ? `Chiffres publiables : score moyen ${cp.testStats.averagePercent} %, ${cp.testStats.atOrAbove} % à ${threshold} % ou plus, sur ${cp.testStats.count} tests. Le studio peut les citer.`
              : `Chiffres du test non publiables : moins de ${MIN_SAMPLE_FOR_STATS} tests en 30 jours. Le studio n’en cite aucun.`}
          </p>
        )}
        {cp.todo.length > 0 && (
          <div className="mt-3">
            <p className="flex items-center gap-1.5 text-xs font-extrabold tracking-[.06em] text-muted uppercase"><Lightbulb className="size-3.5" aria-hidden />Aujourd&apos;hui</p>
            <ul className="mt-1 grid gap-1 text-sm">{cp.todo.map((t) => <li key={t}>• {t}</li>)}</ul>
          </div>
        )}
      </section>)}

      {/* 2. Studio */}
      {tab === "creer" && (<section className="mt-6 rounded-xl border border-line bg-white p-4">
        <h2 className={h2}><Sparkles className="size-4 text-accent" aria-hidden />Studio de contenu</h2>
        <Studio
          key={facts.id}
          settings={<>
          <p className="mt-1 mb-3 text-sm text-muted">
          Les idées et les posts suivent votre ligne éditoriale : {pillars.map((p) => `${p.label} ${p.share} %`).join(" · ")}. <Link href={`/admin/marketing/ligne-editoriale?public=${kind}`} className="font-semibold underline">Modifier la ligne éditoriale</Link>
        </p>
        <WriterPicker initial={{ provider: writer.provider, claudeModel: writer.claudeModel, openaiModel: writer.openaiModel }} openaiKey={Boolean(process.env.OPENAI_API_KEY)} openaiEnvModel={process.env.OPENAI_MODEL ?? ""} />
        <ImageGeneratorPicker initial={imageGenerator} minimaxKey={minimaxEnabled()} openaiKey={Boolean(process.env.OPENAI_API_KEY)} />
          </>}
          ia={ia}
          cohortId={facts.id}
          channels={Object.entries(CHANNELS).map(([value, c]) => ({ value, label: c.label }))}
          pillars={pillars.map((p) => ({ value: p.key, label: p.label, destination: p.destination, examples: p.examples }))}
          formats={Object.entries(FORMATS).map(([value, f]) => ({ value, label: f.label, channels: f.channels }))}
          destinations={Object.entries(destinations).filter(([k]) => testOn || k !== "test").map(([value, d]) => ({ value, label: d.label }))}
        />
      </section>)}

      {/* 3. Library and results */}
      {onPublications && library && recent && linkedin && results && balance && (<section className="mt-6 rounded-xl border border-line bg-white p-4">
        <h2 className={h2}><BookMarked className="size-4 text-accent" aria-hidden />Bibliothèque et résultats</h2>
        {erreur && <p role="alert" className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">{erreur}</p>}
        {byEbos ? (
          <p className="mt-2 rounded-lg bg-slate-50 px-3 py-2 text-sm">EBOS publie ces posts : chacun lui est remis dès qu’il a un jour, et son état chez EBOS est écrit dessous. <Link href="/admin/marques#publication" className="underline">Changer qui publie</Link></p>
        ) : linkedin.state !== "connected" ? (
          <p className="mt-2 rounded-lg bg-slate-50 px-3 py-2 text-sm">Publication LinkedIn directe : {linkedin.state === "expired" ? "connexion expirée, " : ""}<Link href="/admin/parametres/linkedin" className="underline">{linkedin.state === "not_configured" ? "à configurer" : "connecter LinkedIn"}</Link>.</p>
        ) : linkedin.expiresSoon ? (
          <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">La connexion LinkedIn expire le {linkedin.expiresAt.toLocaleDateString("fr-FR")} : <Link href="/admin/parametres/linkedin" className="underline">reconnecter</Link>.</p>
        ) : null}
        <details className="mt-2 rounded-lg bg-slate-50 px-3 py-2 text-sm">
          <summary className="cursor-pointer font-semibold">Équilibre éditorial, 30 derniers jours ({recent.length} post{recent.length > 1 ? "s" : ""})</summary>
          <p className="mt-1 text-muted">{pillars.map((p) => `${p.label} ${balance.byPillar[p.key as keyof typeof balance.byPillar] ?? 0}`).join(" · ")}</p>
          <p className="text-muted">Liens : {(Object.keys(destinations) as Array<keyof typeof ALL_DESTINATIONS>).map((k) => `${ALL_DESTINATIONS[k].label.toLowerCase()} ${balance.byDestination[k]}`).join(" · ")}</p>
          {balance.advice && <p className="mt-1 font-semibold text-accent-ink">{balance.advice}</p>}
        <WhatWorks results={results} noun={ia ? "contacts" : "analyses"} labels={{
          media: (k) => (k === "unknown" ? "Support non précisé" : MEDIA[k as Media] ?? k),
          format: (k) => FORMATS[k as keyof typeof FORMATS]?.label ?? k,
          channel: (k) => CHANNELS[k as keyof typeof CHANNELS]?.label ?? k,
          pillar: (k) => label(k),
        }} />
        </details>
        <div className="mt-4">
          <MarketingWorkspace key={facts.id} title="Publications" empty="Gardez une variante du studio pour l’afficher ici."
            groups={[{value:"draft", label:"Brouillons"}, {value:"scheduled", label:"Programmées"}, {value:"published", label:"Publiées"}, {value:"error", label:"À reprendre"}]}
            items={library.map((p) => {
              const group = p.publishedAt || p.linkedinUrn ? "published" : p.publishError ? "error" : p.scheduledFor ? "scheduled" : "draft";
              const late = p.publishError?.startsWith(RESCHEDULE_PREFIX) ?? false;
              const status = {draft:"Brouillon", scheduled:"Programmée", published:"Publiée", error: late ? "À reprogrammer" : "En erreur"}[group];
              const ebos = spgLine(p, publisher);
              return { id: p.id, title: p.topic || p.text.split("\n").find(Boolean)?.slice(0, 100) || p.code, subtitle: `${CHANNELS[p.channel as keyof typeof CHANNELS]?.label ?? p.channel} · ${status}`, group, searchText: p.text,
                detail: <div className={detailGrid}>
                  <article className={workspacePanel}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold">{CHANNELS[p.channel as keyof typeof CHANNELS]?.label ?? p.channel} · {label(pillarOf(p, kind))}{p.format && p.format !== "standard" ? ` · ${FORMATS[p.format as keyof typeof FORMATS]?.label ?? p.format}` : ""} · vers {ALL_DESTINATIONS[p.destination as keyof typeof ALL_DESTINATIONS]?.label.toLowerCase() ?? p.destination}</span>
                  <span className="text-muted">{p.visitors} visiteur{p.visitors > 1 ? "s" : ""} · {p.destination === "test" || p.tests > 0 ? `${p.tests} test${p.tests > 1 ? "s" : ""} ouvert${p.tests > 1 ? "s" : ""} (${p.testsDone} fait${p.testsDone > 1 ? "s" : ""}) · ` : ""}{p.leads} {ia ? "contact" : "analyse"}{p.leads > 1 ? "s" : ""} · {p.paid} inscription{p.paid > 1 ? "s" : ""} · {p.code}</span>
                </div>
                {p.autoDraft && !p.publishedAt && <p className="mt-1 inline-block rounded-full bg-[#e6eef8] px-2 py-0.5 text-xs font-semibold text-[#2f6fb5]">Proposé automatiquement : à relire, puis à programmer ou à supprimer</p>}
                {p.publishError && <p className={`mt-1 rounded-lg px-2.5 py-1.5 text-xs ${late ? "bg-amber-50 text-amber-900" : "bg-red-50 text-red-800"}`}>{late ? "" : "Publication non partie : "}{p.publishError}</p>}
                {ebos && <p className="mt-1 rounded-lg bg-slate-50 px-2.5 py-1.5 text-xs">{ebos}</p>}
                {p.topic && <p className="mt-1 text-xs text-muted">Sujet : {p.topic}</p>}
                <PostEditor postId={p.id} initial={p.text} editable={!p.publishedAt && !p.linkedinUrn} />
                  </article>
                  <aside className={workspaceAside}>
                    <h3 className="font-bold">Actions et médias</h3>
                <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
                  {p.channel === "linkedin" && (byEbos || linkedin.state === "connected") && !p.linkedinUrn && !p.publishedAt && <LinkedinPublish postId={p.id} byEbos={byEbos} images={p.images.map((i) => ({ id: i.id, headline: i.headline }))} />}
                  {(SCHEDULABLE_CHANNELS as readonly string[]).includes(p.channel) && !p.linkedinUrn && !p.publishedAt && (p.scheduledFor && !p.publishError ? (
                    <form action={unschedulePost} className="flex flex-wrap items-center gap-2"><input type="hidden" name="postId" value={p.id} /><span className="rounded-full bg-accent-soft px-2.5 py-1 text-xs font-semibold text-accent-ink">Programmé le {p.scheduledFor.toLocaleDateString("fr-FR", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short" })}{(p.autoReview as { decision?: string } | null)?.decision === "scheduled" ? " par le système" : ""}</span><SubmitButton className={ghost}>Déprogrammer</SubmitButton></form>
                  ) : (
                    <form action={schedulePost} className="flex flex-wrap items-center gap-1.5"><input type="hidden" name="postId" value={p.id} />
                      <input type="date" name="day" required min={new Date().toISOString().slice(0, 10)} aria-label="Jour de publication" className="rounded-lg border border-line px-2 py-1 text-sm" />
                      {p.images.length > 0 && <select key={String(p.images[0]!.id)} name="imageId" defaultValue={p.images[0]!.id} aria-label="Visuel" className="rounded-lg border border-line px-2 py-1 text-sm"><option value="">Sans visuel</option>{p.images.map((i) => <option key={i.id} value={i.id}>Visuel n° {i.id}</option>)}</select>}
                      <SubmitButton className={ghost}>Programmer</SubmitButton>
                    </form>
                  ))}
                  {p.linkedinUrn && (p.linkedinUrn.startsWith("https://") || p.channel === "linkedin") && <a href={p.linkedinUrn.startsWith("https://") ? p.linkedinUrn : `https://www.linkedin.com/feed/update/${p.linkedinUrn}/`} target="_blank" rel="noopener" className={ghost}>Voir la publication</a>}
                  <form action={togglePublished}><input type="hidden" name="postId" value={p.id} /><SubmitButton className={ghost}>{p.publishedAt ? `Publié le ${p.publishedAt.toLocaleDateString("fr-FR")}` : "Marquer publié"}</SubmitButton></form>
                  {(p.publishedAt || p.linkedinUrn) && <MediaPicker postId={p.id} initial={(p.media as Media | null) ?? null} />}
                  <form action={deletePost}><input type="hidden" name="postId" value={p.id} /><SubmitButton className={ghost} aria-label="Supprimer"><Trash2 className="size-4" aria-hidden />Supprimer</SubmitButton></form>
                </div>
                {imageGeneratorReady() && <ImagePanel postId={p.id} kind={kind} size={canvasLabel(p.channel)} defaults={imageDefaults(p.visualBrief)} initial={p.images.map((i) => ({ id: i.id, headline: i.headline, createdAt: i.createdAt.toISOString(), expiry: expiry(i.imagePathname) }))} />}
                <AnimationPanel postId={p.id} treatments={treatmentsOf(p.video)} footageAvailable={minimaxEnabled()} finalAvailable={headlessRenderEnabled()} defaultFormat={formatForChannel(p.channel)} initial={p.animations.map((a) => ({ id: a.id, title: a.title, status: a.status, ready: Boolean(a.blobPathname), auto: Boolean(a.autoRender) && a.status === "draft" }))} />
                {p.channel === "tiktok" && minimaxEnabled() && <VideoPanel postId={p.id} defaultPrompt={openingPrompt(p.video)} images={p.images.map((i) => ({ id: i.id, headline: i.headline }))} initial={p.videos.map((v) => ({ id: v.id, status: v.status, error: v.error, prompt: v.prompt, ready: Boolean(v.blobPathname), createdAt: v.createdAt.toISOString(), expiry: expiry(v.blobPathname) }))} />}
                  </aside>
                </div> };
            })} />
        </div>
      </section>)}

      {/* 4. Follow-ups */}
      {tab === "relances" && segments && (<section className="mt-6 rounded-xl border border-line bg-white p-4">
        <h2 className={h2}><Users className="size-4 text-accent" aria-hidden />Relances ciblées</h2>
        <p className="mt-1 text-sm text-muted">
          {ia
            ? "Seulement les personnes qui ont fait le diagnostic d’automatisation et accepté d’être recontactées, sans place payée au Bâtisseur IA, pas relancées d’ici depuis 3 jours. Classées selon leur aisance avec l’ordinateur. Un message personnel chacun, envoyé par vous : jamais d’envoi groupé."
            : "Seulement les personnes qui ont accepté d’être recontactées, sans place payée, pas relancées d’ici depuis 3 jours. Classées selon ce qu’elles ont fait : appel, score au test, analyse. Un message personnel chacun, envoyé par vous : jamais d’envoi groupé."}
        </p>
        <div className="mt-4">
          <MarketingWorkspace key={facts.id} title="Prospects" empty="Personne à relancer pour l’instant."
            groups={segments.map((s) => ({ value: s.key, label: `${s.label} (${s.leads.length})` }))}
            settings={testOn ? <details className="mt-4 border-t border-line pt-3 text-sm"><summary className="cursor-pointer font-semibold">Réglages du test</summary>
            <form action={saveTestThreshold} className="mt-3 flex flex-wrap items-center gap-2 rounded-lg bg-slate-50 px-3 py-2 text-sm">
            <label htmlFor="testThreshold" className="font-medium">Seuil du test</label>
            <input id="testThreshold" name="testThreshold" type="number" min={20} max={100} step={5} defaultValue={threshold} className="w-20 rounded-lg border border-line px-2 py-1 text-base" />
            <span className="text-muted">% · à partir de ce score : « Test réussi » ; en dessous : « Test à consolider ».</span>
            <SubmitButton className={ghost}>Enregistrer</SubmitButton>
          </form></details> : null}
            items={segments.flatMap((s) => s.leads.map((l) => ({
              id: l.id, title: `${l.firstName} ${l.lastName}`, subtitle: s.label, group: s.key, searchText: `${l.email} ${l.whatsapp ?? ""}`,
              detail: <FollowupRow lead={{ ...l, lastContactAt: l.lastContactAt?.toISOString() ?? null }} cohortId={facts.id} segment={s.key} segmentLabel={s.label} segmentHint={s.hint} />
            })))} />
        </div>
      </section>)}
    </main>
  );
}

/** The MiniMax prompt the studio wrote for the opening shot. */
function openingPrompt(video: string | null): string {
  try {
    return (JSON.parse(video ?? "{}") as { minimaxPrompt?: string }).minimaxPrompt ?? "";
  } catch {
    return "";
  }
}

function Kpi({ value, label }: { value: string; label: string }) {
  return <div className="rounded-lg border border-line px-3 py-2"><div className="display text-2xl font-black">{value}</div><div className="text-xs text-muted">{label}</div></div>;
}

const h2 = "flex items-center gap-2 text-xs font-extrabold tracking-[.06em] text-muted uppercase";
const ghost = "inline-flex items-center gap-1.5 rounded-lg border border-line bg-white px-3 py-1.5 font-semibold";

/** The image panel's starting values, from the post's visual brief. */
function imageDefaults(visualBrief: string): { scene: string; headline: string; keyword: string } {
  try {
    const v = JSON.parse(visualBrief) as { scene?: string; onScreenText?: string; imagePrompt?: string; keyword?: string };
    // The colour instruction never stays in the headline (Ben, 19/12/2026): it becomes the keyword.
    const split = splitHeadline(v.onScreenText ?? "", v.keyword ?? "");
    const headline = split.headline.slice(0, 70);
    return { scene: v.imagePrompt || v.scene || "", headline, keyword: split.keyword || defaultKeyword(headline) };
  } catch {
    return { scene: "", headline: "", keyword: "" };
  }
}

function canvasLabel(channel: string): string {
  const c = CANVAS[channel as keyof typeof CANVAS] ?? CANVAS.linkedin;
  return `${c.width} × ${c.height}`;
}
