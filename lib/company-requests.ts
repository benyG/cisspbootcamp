import { STATUSES as ENTERPRISE_STATUSES, type Status as EnterpriseStatus } from "@/lib/enterprise";
import { STATUSES as QUOTE_STATUSES, type QuoteStatus } from "@/lib/quotes-options";

/**
 * One inbox for the companies (audit, 10/12): the CISSP / CC team training
 * quotes (/entreprises) and the Bâtisseur IA requests (/ia/entreprises)
 * stay two records, with their own detail and offer, but Ben reads them in
 * one list, by programme, newest first. Pure.
 */

export const COMPANY_PROGRAMS = { cert: "Formation CISSP / CC", ia: "Bâtisseur IA" } as const;
export type CompanyProgram = keyof typeof COMPANY_PROGRAMS;

export type CompanyRequest = {
  program: CompanyProgram;
  id: number;
  organization: string;
  contact: string;
  country: string;
  summary: string;
  status: string;
  statusLabel: string;
  /** Still waiting for Ben's first answer. */
  toHandle: boolean;
  closed: boolean;
  href: string;
  createdAt: Date;
};

type Quote = { id: number; organization: string; contactName: string; country: string; status: string; createdAt: Date; summary: string };
type Enterprise = { id: number; organization: string; contactName: string; country: string; status: string; createdAt: Date; summary: string };

export function companyRequests(quotes: readonly Quote[], enterprises: readonly Enterprise[]): CompanyRequest[] {
  const fromQuote = (q: Quote): CompanyRequest => ({
    program: "cert", id: q.id, organization: q.organization, contact: q.contactName, country: q.country, summary: q.summary, status: q.status,
    statusLabel: QUOTE_STATUSES[q.status as QuoteStatus] ?? q.status, toHandle: q.status === "new", closed: q.status === "won" || q.status === "lost",
    href: `/admin/devis?id=${q.id}`, createdAt: q.createdAt,
  });
  const fromEnterprise = (e: Enterprise): CompanyRequest => ({
    program: "ia", id: e.id, organization: e.organization, contact: e.contactName, country: e.country, summary: e.summary, status: e.status,
    statusLabel: ENTERPRISE_STATUSES[e.status as EnterpriseStatus] ?? e.status, toHandle: e.status === "new", closed: e.status === "won" || e.status === "lost",
    href: `/admin/entreprises/${e.id}`, createdAt: e.createdAt,
  });
  return [...quotes.map(fromQuote), ...enterprises.map(fromEnterprise)].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
}

export type CompanyFilter = { program: CompanyProgram | null; open: boolean };

/** The list under a filter: one programme or both; only the requests still open, or all. */
export function filterCompanyRequests(rows: readonly CompanyRequest[], f: CompanyFilter): CompanyRequest[] {
  return rows.filter((r) => (!f.program || r.program === f.program) && (!f.open || !r.closed));
}
