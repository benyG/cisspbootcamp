"use server";

import { auth } from "@/auth";
import { prisma } from "@/lib/db";

/**
 * The admin's search beyond its pages (Ben, 11/12/2026): a prospect by name or
 * e-mail, a cohort, a blog article. The sidebar's search box calls it from
 * two letters on; each result opens its page.
 */

export type SearchHit = { href: string; label: string; kind: "Prospect" | "Cohorte" | "Article" };

export async function searchAdmin(raw: string): Promise<SearchHit[]> {
  const session = await auth();
  if (!session?.user?.email) return [];
  const q = raw.trim().slice(0, 80);
  if (q.length < 2) return [];
  const [leads, cohorts, posts] = await Promise.all([
    prisma.lead.findMany({ where: { OR: [{ firstName: { contains: q } }, { lastName: { contains: q } }, { email: { contains: q } }] }, orderBy: { heatScore: "desc" }, take: 6, select: { id: true, firstName: true, lastName: true, email: true } }).catch(() => []),
    prisma.cohort.findMany({ where: { name: { contains: q } }, orderBy: { startsAt: "desc" }, take: 4, select: { id: true, name: true } }).catch(() => []),
    prisma.blogPost.findMany({ where: { title: { contains: q } }, orderBy: { updatedAt: "desc" }, take: 4, select: { id: true, title: true } }).catch(() => []),
  ]);
  return [
    ...leads.map((l) => ({ href: `/admin/leads/${l.id}`, label: `${l.firstName} ${l.lastName}`.trim() || l.email, kind: "Prospect" as const })),
    ...cohorts.map((c) => ({ href: `/admin/cohortes/${c.id}`, label: c.name, kind: "Cohorte" as const })),
    ...posts.map((p) => ({ href: `/admin/blog/${p.id}`, label: p.title, kind: "Article" as const })),
  ];
}
