import { randomBytes } from "node:crypto";

import { prisma } from "@/lib/db";
import { CISSP_DOMAINS, domainNumber } from "@/lib/evaluations";
import { recordEvent } from "@/lib/tracking/server";

import { ExamBootError } from "./client";
import { EXAM_MINUTES, PROGRAMME_PREFIX, PROGRAMME_QUESTIONS, type ProgrammeKind } from "./programme-shared";
import { cisspDomains, createDomainTest } from "./v1";

/**
 * The two buttons of a programme page (Ben, 23/12/2026): five questions on
 * one CISSP domain, as a test (corrected) or as an exam (timed, no
 * correction). Built on ExamBoot's v1 API, the only one that takes a domain.
 * The visitor stays anonymous: ExamBoot gets a made-up recipient and sends no
 * e-mail; the personal link opens the test in guest mode.
 */

const REUSE_HOURS = 24;
/** Same reserve as the other practice tests: ExamBoot allows 30 creations a minute. */
const BUDGET_PER_MINUTE = 20;
const CATALOGUE_MS = 3_600_000;

let catalogue: { at: number; ids: Map<number, number> } | null = null;

/** CISSP domain number → ExamBoot's own id, read once an hour. */
async function domainId(domain: number, now: Date): Promise<number> {
  if (!catalogue || now.getTime() - catalogue.at > CATALOGUE_MS) {
    const ids = new Map<number, number>();
    for (const d of await cisspDomains()) { const n = domainNumber(d.name); if (n && d.questions >= PROGRAMME_QUESTIONS) ids.set(n, d.id); }
    catalogue = { at: now.getTime(), ids };
  }
  const id = catalogue.ids.get(domain);
  if (!id) throw new ExamBootError(`Domaine CISSP ${domain} introuvable dans ExamBoot`, 502);
  return id;
}

/** For the tests: forget what was read. */
export const forgetCatalogue = () => { catalogue = null; };

export const programmePlacement = (domain: number, kind: ProgrammeKind) => `${PROGRAMME_PREFIX}${domain}-${kind}`;

/** The visitor's own test on this domain; an unfinished one from today is opened again. */
export async function programmeTest(input: { domain: number; kind: ProgrammeKind; visitorId: string }, now = new Date()): Promise<{ code: string; url: string }> {
  const { domain, kind, visitorId } = input;
  const placement = programmePlacement(domain, kind);
  const open = await prisma.practiceTest.findFirst({
    where: { visitorId, placement, status: "pending", createdAt: { gt: new Date(now.getTime() - REUSE_HOURS * 3_600_000) } },
    orderBy: { createdAt: "desc" },
  });
  if (open) {
    await recordEvent({ name: "examboot_click", visitorId, label: placement });
    return { code: open.code, url: open.url };
  }
  const recent = await prisma.practiceTest.count({ where: { createdAt: { gt: new Date(now.getTime() - 60_000) } } });
  if (recent >= BUDGET_PER_MINUTE) throw new ExamBootError("Trop de tests créés dans la minute", 429);

  const name = CISSP_DOMAINS.find((d) => d.n === domain)!.name;
  const created = await createDomainTest({
    type: kind,
    title: `CISSP, domaine ${domain} : ${name}`.slice(0, 120),
    domains: [{ id: await domainId(domain, now), questions: PROGRAMME_QUESTIONS }],
    ...(kind === "exam" ? { timer: EXAM_MINUTES } : {}),
    dueAt: new Date(now.getTime() + 2 * 86_400_000),
    recipients: [{ email: `visiteur-${randomBytes(9).toString("hex")}@programme.invalid`, name: "Visiteur" }],
  });
  const url = created.recipients[0]?.link;
  if (!url) throw new ExamBootError("Réponse ExamBoot sans lien de test", 502);
  await prisma.practiceTest.create({ data: { code: created.code, url, placement, visitorId, questions: PROGRAMME_QUESTIONS } });
  await recordEvent({ name: "examboot_click", visitorId, label: placement });
  return { code: created.code, url };
}

/** What this visitor last did on a domain, for each button. */
export async function programmeHistory(domain: number, visitorId: string | null) {
  if (!visitorId) return [];
  const rows = await prisma.practiceTest.findMany({
    where: { visitorId, placement: { in: [programmePlacement(domain, "test"), programmePlacement(domain, "exam")] } },
    orderBy: { createdAt: "desc" },
    take: 10,
  });
  return (["test", "exam"] as const).flatMap((kind) => {
    const row = rows.find((r) => r.placement === programmePlacement(domain, kind));
    return row ? [{ kind, code: row.code, status: row.status, correct: row.correct, questions: row.questions, createdAt: row.createdAt }] : [];
  });
}
