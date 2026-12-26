import { CohortStatus, type Prisma, type PrismaClient } from "@prisma/client";

/**
 * Starting rows that Ben then manages in the admin (cohorts, availability).
 *
 * The seed runs on every production deploy. It used to look for each row and
 * create it again when missing, so « Cohorte janvier 2027 » went back on sale
 * after Ben deleted it (26/12/2026). These rows are now written once, on an
 * empty base, and a marker in site_settings records it: whatever Ben deletes,
 * renames or moves afterwards stays as he left it.
 */
type Db = Pick<PrismaClient, "siteSetting" | "cohort" | "availabilityRule" | "$transaction">;

export const SEEDED = {
  cohorts: "seed.cohorts",
  availability: "seed.availability_rules",
  consulting: "seed.consulting_rules",
} as const;

/**
 * Runs `create` at most once per database. A base that already holds such rows
 * is only marked. Rows and marker are written together, so a retry after a
 * lost connection neither skips nor doubles them.
 */
async function seedOnce(db: Db, key: string, isEmpty: () => Promise<boolean>, create: (tx: Prisma.TransactionClient) => Promise<unknown>, now: Date): Promise<boolean> {
  if (await db.siteSetting.findUnique({ where: { key } })) return false;
  const empty = await isEmpty();
  await db.$transaction(
    async (tx) => {
      if (empty) await create(tx);
      await tx.siteSetting.create({ data: { key, value: { at: now.toISOString() } } });
    },
    { maxWait: 10_000, timeout: 30_000 },
  );
  return empty;
}

/** One open CISSP cohort and one open CC session, so a new base sells from day one. */
export function seedCohorts(db: Db, now = new Date()): Promise<boolean> {
  // CC dated from today (first Monday at least 4 weeks out) so admissions are
  // open whenever the seed runs: a fixed date closed them in CI on 9/11/2026.
  const startsAt = new Date(now);
  startsAt.setUTCDate(startsAt.getUTCDate() + 28);
  startsAt.setUTCDate(startsAt.getUTCDate() + ((8 - startsAt.getUTCDay()) % 7));
  startsAt.setUTCHours(18, 0, 0, 0);
  const endsAt = new Date(startsAt.getTime() + 14 * 24 * 3600_000 + 2 * 3600_000);

  return seedOnce(
    db,
    SEEDED.cohorts,
    async () => (await db.cohort.count()) === 0,
    (tx) =>
      tx.cohort.createMany({
        data: [
          // First commercial milestone (CADRAGE §10): cohort 1, January 2027.
          {
            program: "cissp",
            name: "Cohorte janvier 2027",
            startsAt: new Date("2027-01-11T18:00:00.000Z"),
            endsAt: new Date("2027-02-19T20:00:00.000Z"),
            capacity: 10,
            status: CohortStatus.open,
          },
          // Entry-level programme (docs/OFFRES.md §3).
          {
            program: "cc",
            name: `Session CC ${startsAt.toLocaleDateString("fr-FR", { month: "long", year: "numeric", timeZone: "UTC" })}`,
            startsAt,
            endsAt,
            capacity: 15,
            status: CohortStatus.open,
          },
        ],
      }),
    now,
  );
}

/** Default discovery-call hours (SPECS A3 example): weekday evenings, four slots. */
export function seedAvailability(db: Db, now = new Date()): Promise<boolean> {
  return seedOnce(
    db,
    SEEDED.availability,
    async () => (await db.availabilityRule.count()) === 0,
    (tx) => tx.availabilityRule.createMany({ data: [1, 2, 3, 4, 5].map((weekday) => ({ weekday, start: "18:00", end: "19:00" })) }),
    now,
  );
}

/** Consulting window: Wednesday, two hours (Ben, 24/09/2026). */
export function seedConsulting(db: Db, now = new Date()): Promise<boolean> {
  return seedOnce(
    db,
    SEEDED.consulting,
    async () => (await db.availabilityRule.count({ where: { kind: "consulting" } })) === 0,
    (tx) => tx.availabilityRule.create({ data: { kind: "consulting", weekday: 3, start: "18:00", end: "20:00" } }),
    now,
  );
}
