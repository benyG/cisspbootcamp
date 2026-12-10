import { describe, expect, it } from "vitest";

import { companyRequests, filterCompanyRequests } from "@/lib/company-requests";

const at = (iso: string) => new Date(iso);
const quotes = [
  { id: 1, organization: "Banque Atlantique", contactName: "Awa", country: "Côte d'Ivoire", status: "new", createdAt: at("2026-12-08T10:00:00Z"), summary: "CISSP · en ligne" },
  { id: 2, organization: "Orange CI", contactName: "Koffi", country: "Côte d'Ivoire", status: "won", createdAt: at("2026-11-02T10:00:00Z"), summary: "CC" },
];
const enterprises = [
  { id: 7, organization: "Cabinet Ndiaye", contactName: "Fatou", country: "SN", status: "call", createdAt: at("2026-12-09T10:00:00Z"), summary: "10 à 50 · Service client" },
];

describe("one inbox for the companies (audit, 10/12)", () => {
  it("lists both kinds newest first, each linking to its own sheet", () => {
    const rows = companyRequests(quotes, enterprises);
    expect(rows.map((r) => `${r.program}${r.id}`)).toEqual(["ia7", "cert1", "cert2"]);
    expect(rows[0]).toMatchObject({ href: "/admin/entreprises/7", statusLabel: "Appel prévu", toHandle: false, closed: false });
    expect(rows[1]).toMatchObject({ href: "/admin/devis?id=1", statusLabel: "Nouvelle", toHandle: true });
    expect(rows[2]).toMatchObject({ closed: true, statusLabel: "Gagné" });
  });

  it("filters by programme, and hides closed requests unless asked", () => {
    const rows = companyRequests(quotes, enterprises);
    expect(filterCompanyRequests(rows, { program: null, open: true }).map((r) => r.id)).toEqual([7, 1]);
    expect(filterCompanyRequests(rows, { program: "cert", open: false }).map((r) => r.id)).toEqual([1, 2]);
    expect(filterCompanyRequests(rows, { program: "ia", open: true }).map((r) => r.id)).toEqual([7]);
  });
});
