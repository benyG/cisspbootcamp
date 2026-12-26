import { Download } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { SubmitButton } from "@/components/admin/SubmitButton";
import { PilotageHeader } from "@/components/admin/PilotageHeader";

import { PilotSection } from "../pilote/section";
import { PORTRAIT_MAX_BYTES, NAME_MAX } from "@/lib/agents/profiles";
import { loadProfiles } from "@/lib/agents/profiles-server";
import { AGENTS, AGENT_IDS, teamActivity } from "@/lib/agents/registry";
import { skillOf } from "@/lib/agents/skill-download";
import { effectiveSkill } from "@/lib/agents/skill-store-server";
import { AGENT_CAP_MAX, AGENT_CAP_MIN } from "@/lib/pilot/rules";
import { TEAM_MAX_TOOL_CALLS, TEAM_MODES, TEAM_MODE_LABEL, TEAM_RUNNERS, WEEKDAY_LABEL, isTeamRunner } from "@/lib/agents/team";
import { lastTeamRuns, loadTeamSettings } from "@/lib/agents/team-server";
import { prisma } from "@/lib/db";

import { BoardSection } from "./board";
import { runTeamNowAction, saveAgentProfileAction, saveAgentSkillAction, saveTeamSettingsAction } from "./actions";

export const dynamic = "force-dynamic";
// « Lancer maintenant » runs an internal agent in the request: several minutes.
export const maxDuration = 300;
export const metadata: Metadata = { title: "Équipe IA", robots: { index: false, follow: false } };

const usd = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "USD", maximumFractionDigits: 2 });

/**
 * The AI team (Ben, 15/12): five agents, each with its job, its tools, its
 * limits and its skill to import into Claude or ChatGPT, and the first name
 * and portrait Ben gives it. For piloting only: never shown to prospects.
 */
export default async function TeamPage({ searchParams }: { searchParams: Promise<{ ok?: string; erreur?: string }> }) {
  const { ok, erreur } = await searchParams;
  const now = new Date();
  const weekAgo = new Date(now.getTime() - 7 * 86_400_000);
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const [profiles, skills, teamSettings, teamRuns, calls, usage] = await Promise.all([
    loadProfiles(),
    Promise.all(AGENT_IDS.map((id) => effectiveSkill(id))),
    Promise.all(TEAM_RUNNERS.map((id) => loadTeamSettings(id))),
    Promise.all(TEAM_RUNNERS.map((id) => lastTeamRuns(id, 3))),
    prisma.actionLog.findMany({ where: { type: "mcp_call", createdAt: { gte: weekAgo } }, select: { payload: true }, take: 5000 }),
    prisma.actionLog.findMany({ where: { type: "ai_usage", createdAt: { gte: monthStart } }, select: { payload: true }, take: 5000 }),
  ]);
  const activity = teamActivity(
    calls.map((c) => (c.payload ?? {}) as { tool?: unknown; ok?: unknown }),
    usage.map((u) => (u.payload ?? {}) as { feature?: unknown; usd?: unknown }),
  );

  return (
    <main className="mx-auto w-full max-w-4xl flex-1 px-5 py-8">
      <PilotageHeader current="team" />
      <p className="mt-2 text-sm text-muted">Cinq agents IA se partagent le pilotage. Chacun a son métier, ses outils, ses limites et sa skill à importer dans Claude ou ChatGPT. Le prénom et le visage que vous leur donnez ne servent qu’ici : ni les prospects ni les participants ne les voient.</p>
      {ok && <p className="mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-900">{ok}</p>}
      {erreur && <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-900">{erreur}</p>}

      <BoardSection />

      <ul className="mt-5 grid gap-4 sm:grid-cols-2">
        {AGENT_IDS.map((id) => {
          const agent = AGENTS[id];
          const profile = profiles[id];
          const done = activity[id];
          const skill = skillOf(id);
          const running = skills[AGENT_IDS.indexOf(id)]!;
          const initial = (profile.name ?? agent.system).slice(0, 1).toUpperCase();
          return (
            <li key={id} className="flex flex-col rounded-xl border border-line bg-white p-4 text-sm">
              <div className="flex items-center gap-3">
                {profile.portrait ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={`/admin/equipe/portrait/${id}`} alt="" width={56} height={56} className="size-14 shrink-0 rounded-full object-cover" />
                ) : (
                  <span aria-hidden className="flex size-14 shrink-0 items-center justify-center rounded-full bg-accent/10 text-xl font-bold text-accent">{initial}</span>
                )}
                <div className="min-w-0">
                  <p className="truncate text-base font-bold">{profile.name ?? agent.system}</p>
                  <p className="text-xs text-muted">{agent.system} · {agent.role}</p>
                </div>
              </div>
              <p className="mt-3">{agent.mission}</p>
              <p className="mt-2 text-xs text-muted">Moteur : {agent.engine}</p>
              <p className="mt-1 text-xs">
                <b>Travaille :</b> {id === "dispatcher" ? "dans la plateforme (pilote automatique)" : isTeamRunner(id) ? `dans la plateforme : ${TEAM_MODE_LABEL[teamSettings[TEAM_RUNNERS.indexOf(id)]!.mode]}` : "depuis Claude ou ChatGPT (moteur interne à venir)"}
                {" · "}<b>Skill :</b> {running.origin === "imported" ? `importée le ${running.importedAt.slice(0, 10)} (${running.sha256.slice(0, 8)})` : `version du dépôt ${running.version}`}
              </p>
              <p className="mt-2 text-xs"><b>Cette semaine :</b> {done.calls} appel{done.calls > 1 ? "s" : ""} d’outils{done.failed ? `, dont ${done.failed} en échec` : ""} · <b>IA ce mois :</b> {usd.format(done.usd)}</p>
              <details className="mt-2 text-xs">
                <summary className="cursor-pointer font-semibold">Outils et limites</summary>
                <p className="mt-1 break-words text-muted">{agent.tools.join(", ")}</p>
                <ul className="mt-1 list-disc pl-4">{agent.limits.map((l) => <li key={l}>{l}</li>)}</ul>
              </details>
              <div className="mt-2 flex flex-wrap gap-x-3 text-xs">
                {agent.links.map((l) => <Link key={l.href} href={l.href} className="text-accent underline">{l.label}</Link>)}
              </div>
              <div className="mt-auto flex flex-wrap items-center gap-2 pt-3">
                {skill && <a href={`/admin/equipe/skill/${id}`} className="inline-flex items-center gap-1 rounded-lg border border-line px-3 py-1.5 text-xs font-semibold"><Download className="size-3.5" aria-hidden />Skill {skill.version}</a>}
              </div>
              {isTeamRunner(id) && (() => {
                const settings = teamSettings[TEAM_RUNNERS.indexOf(id)]!;
                const runs = teamRuns[TEAM_RUNNERS.indexOf(id)]!;
                return (
                  <details className="mt-2 text-xs">
                    <summary className="cursor-pointer font-semibold">Travail dans la plateforme</summary>
                    <p className="mt-1 text-muted">{id === "strategist" ? "Un passage par semaine, le jour de sa note" : "Réveillé tout seul quand une partie l’attend"}, {settings.maxToolCalls} appels d’outils au plus, avec sa skill et ses seuls outils.</p>
                    <form action={saveTeamSettingsAction} className="mt-2 grid gap-2">
                      <input type="hidden" name="agent" value={id} />
                      <label className="grid gap-1">Mode
                        <select key={String(settings.mode)} name="mode" defaultValue={settings.mode} className="rounded-lg border border-line px-2 py-1.5">
                          {TEAM_MODES.map((m) => <option key={m} value={m}>{TEAM_MODE_LABEL[m]}</option>)}
                        </select>
                      </label>
                      {id === "strategist" ? <>
                      <label className="grid gap-1">Heure de sa note (UTC)
                        <input type="number" name="hourUtc" min={0} max={23} defaultValue={settings.hourUtc} className="w-24 rounded-lg border border-line px-2 py-1.5" />
                      </label>
                      <label className="grid gap-1">Jour
                        <select key={String(settings.weekday ?? "")} name="weekday" defaultValue={settings.weekday ?? ""} className="rounded-lg border border-line px-2 py-1.5">
                          <option value="">Le jeudi, avant le plan du vendredi (conseillé)</option>
                          {WEEKDAY_LABEL.map((d, i) => <option key={d} value={i}>Le {d} seulement</option>)}
                        </select>
                      </label>
                      </> : <><input type="hidden" name="hourUtc" value={settings.hourUtc} /><input type="hidden" name="weekday" value={settings.weekday ?? ""} /></>}
                      {id === "seo-blogger" && (
                        <label className="flex items-center gap-2"><input type="checkbox" name="paidImages" defaultChecked={settings.paidImages} />Il peut générer l’image d’un article (MiniMax, facturée), une par passage au plus</label>
                      )}
                      <label className="grid gap-1">Plafond d’appels d’outils par passage ({AGENT_CAP_MIN} à {AGENT_CAP_MAX}, {TEAM_MAX_TOOL_CALLS} par défaut)
                        <input type="number" name="maxToolCalls" min={AGENT_CAP_MIN} max={AGENT_CAP_MAX} defaultValue={settings.maxToolCalls} className="w-24 rounded-lg border border-line px-2 py-1.5" />
                      </label>
                      <label className="grid gap-1">Consignes permanentes
                        <textarea name="brief" defaultValue={settings.brief} maxLength={1500} rows={3} className="rounded-lg border border-line px-2 py-1.5" />
                      </label>
                      <SubmitButton className="justify-self-start rounded-lg bg-accent px-3 py-1.5 font-semibold text-white">Enregistrer</SubmitButton>
                    </form>
                    {settings.mode !== "off" && (
                      <form action={runTeamNowAction} className="mt-2">
                        <input type="hidden" name="agent" value={id} />
                        <SubmitButton className="rounded-lg border border-line px-3 py-1.5 font-semibold">Lancer maintenant (quelques minutes)</SubmitButton>
                      </form>
                    )}
                    {runs.length > 0 && (
                      <ul className="mt-2 grid gap-2">
                        {runs.map((r) => (
                          <li key={r.at} className="rounded-lg border border-dashed border-line p-2">
                            <p><b>{r.at.slice(0, 16).replace("T", " ")} UTC</b> · {TEAM_MODE_LABEL[r.mode as keyof typeof TEAM_MODE_LABEL] ?? r.mode} · {r.status} · {r.actions.length} appel{r.actions.length > 1 ? "s" : ""}{r.error ? ` · ${r.error}` : ""}</p>
                            {r.actions.some((a) => !a.ok) && (
                              <ul className="mt-1 text-red-700">
                                {r.actions.filter((a) => !a.ok).map((a, i) => <li key={i}>Échec de {a.tool} : {a.error ?? "raison non enregistrée"}</li>)}
                              </ul>
                            )}
                            {r.report && <p className="mt-1 whitespace-pre-line">{r.report}</p>}
                          </li>
                        ))}
                      </ul>
                    )}
                  </details>
                );
              })()}
              <details className="mt-2 text-xs">
                <summary className="cursor-pointer font-semibold">Importer une skill</summary>
                <p className="mt-1 text-muted">Une skill donne les consignes de l’agent, rien de plus : ses outils, la délégation et les plafonds restent ceux de l’application.</p>
                <form action={saveAgentSkillAction} className="mt-2 grid gap-2">
                  <input type="hidden" name="agent" value={id} />
                  <input type="file" name="skill" accept=".zip,application/zip" />
                  <SubmitButton className="justify-self-start rounded-lg bg-accent px-3 py-1.5 font-semibold text-white">Importer</SubmitButton>
                </form>
                {running.origin === "imported" && (
                  <form action={saveAgentSkillAction} className="mt-2">
                    <input type="hidden" name="agent" value={id} />
                    <input type="hidden" name="restore" value="yes" />
                    <SubmitButton className="rounded-lg border border-line px-3 py-1.5 font-semibold">Revenir à la version du dépôt</SubmitButton>
                  </form>
                )}
              </details>
              <details className="mt-2 text-xs">
                <summary className="cursor-pointer font-semibold">Prénom et visage</summary>
                <form action={saveAgentProfileAction} className="mt-2 grid gap-2">
                  <input type="hidden" name="agent" value={id} />
                  <label className="grid gap-1">Prénom (vide = {agent.system})
                    <input name="name" defaultValue={profile.name ?? ""} maxLength={NAME_MAX} className="rounded-lg border border-line px-2 py-1.5" />
                  </label>
                  <label className="grid gap-1">Portrait (PNG ou JPEG, {PORTRAIT_MAX_BYTES / 1024 / 1024} Mo au plus)
                    <input type="file" name="portrait" accept="image/png,image/jpeg" />
                  </label>
                  {profile.portrait && <label className="flex items-center gap-2"><input type="checkbox" name="removePortrait" value="yes" />Retirer le portrait</label>}
                  <SubmitButton className="justify-self-start rounded-lg bg-accent px-3 py-1.5 font-semibold text-white">Enregistrer</SubmitButton>
                </form>
              </details>
            </li>
          );
        })}
      </ul>

      <PilotSection />

      <section className="mt-6 rounded-xl border border-line bg-white p-4 text-sm">
        <h2 className="font-bold">Installer un agent dans Claude</h2>
        <ol className="mt-2 grid list-decimal gap-1 pl-5 text-ink-2">
          <li>Téléchargez sa skill (bouton « Skill » de sa carte).</li>
          <li>Dans Claude : Paramètres › Capacités › Skills › importer le fichier ZIP.</li>
          <li>Créez un projet à son nom, activez le connecteur « CISSP Bootcamp » (Prise MCP) et sa skill.</li>
          <li>Les droits restent ceux de la Prise MCP : rien de plus que ce que vous avez accordé.</li>
        </ol>
      </section>
    </main>
  );
}
