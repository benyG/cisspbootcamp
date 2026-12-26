import { cycleWeekKey } from "@/lib/cycle/rules";
import { mergeMemory } from "@/lib/cycle/report";
import { loadMemory, saveMemory } from "@/lib/cycle/memory-server";
import { prisma } from "@/lib/db";
import { NOTE_MAX, outgoingProblem } from "@/lib/ebos/missions";
import { attachDeliverable } from "@/lib/ebos/missions-server";

import { AGENTS } from "./registry";
import { BRAND_LABEL, type SubBrand } from "./submissions";

/**
 * The Strategist's Thursday note (26/12/2026): what worked, what did not,
 * the evidence and a suggestion, for one brand. It goes back to EBOS on the
 * account of the brand's latest mission, before EBOS prepares the next plan
 * on Friday, and stays in the lessons memory. It sets nothing.
 */

export type StrategistNote = { brand: SubBrand; worked: string; did_not: string; evidence: string; suggestion: string };

/** The note as EBOS reads it, within its limit: each part shortened rather than one lost. Pure. */
export function noteForEbos(n: StrategistNote, max = NOTE_MAX): string {
  const parts: Array<[string, string]> = [["Marche", n.worked], ["Ne marche pas", n.did_not], ["Preuves", n.evidence], ["Suggestion", n.suggestion]];
  const room = Math.floor((max - parts.reduce((s, [t]) => s + t.length + 4, 0)) / parts.length);
  const spare = parts.reduce((s, [, v]) => s + Math.max(0, room - v.length), 0);
  const long = parts.filter(([, v]) => v.length > room).length || 1;
  const cap = room + Math.floor(spare / long);
  return parts.map(([t, v]) => `${t} : ${v.length > cap ? `${v.slice(0, cap - 1)}…` : v}`).join(" ").slice(0, max);
}

export async function addStrategistNote(n: StrategistNote, now = new Date()): Promise<{ ok: true; mission: string | null; message: string } | { ok: false; error: string }> {
  for (const v of [n.worked, n.did_not, n.evidence, n.suggestion]) {
    const problem = outgoingProblem(v);
    if (problem) return { ok: false, error: problem };
  }
  const weekKey = cycleWeekKey(now);
  const said = await prisma.actionLog.findFirst({ where: { type: "strategist_note", AND: [{ payload: { path: "$.brand", equals: n.brand } }, { payload: { path: "$.weekKey", equals: weekKey } }] }, select: { id: true } });
  if (said) return { ok: false, error: `La note de cette semaine est déjà écrite pour ${BRAND_LABEL[n.brand]}.` };
  // The latest plan's mission of the brand: EBOS reads its account on Friday.
  const mission = await prisma.ebosAction.findFirst({ where: { brandId: n.brand, status: { notIn: ["closed", "cancelled"] } }, orderBy: [{ dueOn: "desc" }, { id: "desc" }], select: { actionId: true } });
  const joined = mission ? await attachDeliverable({ actionId: mission.actionId, brandId: n.brand, kind: "report", ref: `strategist_note:${n.brand}-${weekKey}`, note: noteForEbos(n), actor: AGENTS.strategist.system, keepStatus: true }, now) : null;
  const text = `[${BRAND_LABEL[n.brand]}] ${n.suggestion}`.slice(0, 300);
  await saveMemory(mergeMemory(await loadMemory(), [{ action: "add", id: "", text, evidence: n.evidence.slice(0, 300), confidence: "low" }], weekKey));
  await prisma.actionLog.create({ data: { type: "strategist_note", payload: { ...n, weekKey, mission: joined?.ok ? (mission?.actionId ?? null) : null, notJoined: joined && !joined.ok ? joined.error : null } } });
  return { ok: true, mission: joined?.ok ? mission!.actionId : null, message: joined?.ok ? `Note jointe au compte rendu de la mission ${mission!.actionId} et gardée dans la mémoire.` : `Note gardée dans la mémoire. ${joined ? `Non jointe à EBOS : ${joined.error}` : "Aucune mission de cette marque à qui la joindre."}` };
}
