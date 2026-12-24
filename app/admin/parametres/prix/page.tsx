import { Tag } from "lucide-react";
import Link from "next/link";

import { SubmitButton } from "@/components/admin/SubmitButton";
import { prisma } from "@/lib/db";

import { PRICED_PROGRAMS, PROGRAMS } from "@/lib/programs";

import { updateProgramPrice, updateTier } from "./actions";

export const dynamic = "force-dynamic";

export default async function PricingPage() {
  const [tiers, rates, programPrices] = await Promise.all([prisma.pricingTier.findMany({ orderBy: { amountUsd: "asc" } }), prisma.exchangeRate.findMany({ orderBy: { currency: "asc" } }), prisma.programPrice.findMany({ where: { program: { in: [...PRICED_PROGRAMS] } } })]);
  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-5 py-8">
      <Link href="/admin" className="text-sm text-muted">← Aujourd&apos;hui</Link>
      <h1 className="mt-3 flex items-center gap-2 text-2xl font-bold"><Tag className="size-6 shrink-0 text-accent" aria-hidden />Tarifs</h1>
      <p className="mt-1 text-sm text-muted">Prix en USD, la monnaie de référence. Un pays absent de toute liste relève de l&apos;international. Un montant à 0 signifie « sur devis ». « En deux fois » : le montant de chaque versement, le second avant le premier jour ; vide = pas de paiement en deux fois.</p>
      <div className="mt-5 grid gap-3">
        {tiers.map((t) => (
          <form key={t.code} action={updateTier} className="grid gap-2 rounded-xl border border-line bg-white p-4">
            <input type="hidden" name="code" value={t.code} />
            <div className="grid grid-cols-[1fr_140px] gap-2">
              <label className="flex flex-col gap-1 text-sm"><span className="font-medium">Libellé <span className="text-muted">({t.code})</span></span><input name="label" defaultValue={t.label} className={input} /></label>
              <label className="flex flex-col gap-1 text-sm"><span className="font-medium">USD</span><input name="amountUsd" type="number" min={0} step={1} defaultValue={t.amountUsd / 100} className={input} /></label>
            </div>
            <label className="flex flex-col gap-1 text-sm"><span className="font-medium">Pays (codes à deux lettres)</span><textarea name="countries" rows={2} defaultValue={(Array.isArray(t.countries) ? (t.countries as string[]) : []).join(", ")} className={input} /></label>
            <label className="flex flex-col gap-1 text-sm"><span className="font-medium">Code de ticket Netticket <span className="text-muted">(mobile money ; vide = désactivé pour ce palier)</span></span><input name="netticketTicketCode" defaultValue={t.netticketTicketCode ?? ""} placeholder="ex. CISSP-AFR" className={input} /></label>
            {t.amountUsd > 0 && <InstallmentFields installmentUsd={t.installmentUsd} code={t.netticketInstallmentCode} placeholder="ex. CISSP-AFR-2X" />}
            <div className="flex justify-end"><SubmitButton className="rounded-lg bg-accent px-4 py-2 font-semibold text-white">Enregistrer</SubmitButton></div>
          </form>
        ))}
      </div>
      {PRICED_PROGRAMS.map((program) => (
      <section key={program} className="mt-8">
        <h2 className="font-semibold">{PROGRAMS[program].name} <span className="font-normal text-muted">· vendu sur {SOLD_ON[program]}</span></h2>
        <p className="mt-1 text-sm text-muted">Les paliers sont les mêmes que pour le bootcamp ; seuls les montants changent. Code Netticket propre à ce programme.</p>
        <div className="mt-3 grid gap-3">
          {tiers.filter((t) => t.amountUsd > 0).map((t) => {
            const price = programPrices.find((p) => p.program === program && p.tier === t.code);
            return (
              <form key={t.code} action={updateProgramPrice} className="grid grid-cols-[minmax(0,1fr)_100px_minmax(0,1fr)_auto] items-end gap-2 rounded-xl border border-line bg-white p-4">
                <input type="hidden" name="program" value={program} />
                <input type="hidden" name="tier" value={t.code} />
                <span className="text-sm font-medium">{t.label}</span>
                <label className="flex flex-col gap-1 text-sm"><span className="font-medium">USD</span><input name="amountUsd" type="number" min={0} step={1} defaultValue={price ? price.amountUsd / 100 : 0} className={input} /></label>
                <label className="flex flex-col gap-1 text-sm"><span className="font-medium">Code Netticket</span><input name="netticketTicketCode" defaultValue={price?.netticketTicketCode ?? ""} placeholder={`ex. ${PROGRAMS[program].shortName}-AFR`} className={input} /></label>
                <SubmitButton className="rounded-lg bg-accent px-4 py-2 font-semibold text-white">Enregistrer</SubmitButton>
                <div className="col-span-4"><InstallmentFields installmentUsd={price?.installmentUsd ?? null} code={price?.netticketInstallmentCode ?? null} placeholder={`ex. ${PROGRAMS[program].shortName}-AFR-2X`} /></div>
              </form>
            );
          })}
        </div>
      </section>
      ))}
      <section className="mt-8 text-sm">
        <h2 className="font-semibold">Taux de change (mis à jour chaque nuit)</h2>
        <p className="mt-1 text-muted">{rates.length ? rates.map((r) => `1 USD = ${r.perUsd.toLocaleString("fr-FR", { maximumFractionDigits: 2 })} ${r.currency}`).join(" · ") : "Aucun taux encore chargé."}</p>
      </section>
    </main>
  );
}
const input = "rounded-lg border border-line px-3 py-2 text-base";
const SOLD_ON: Record<(typeof PRICED_PROGRAMS)[number], string> = { cc: "/demarrer", ia: "/ia (bientôt)" };

/** Payment in two instalments (lib/installments.ts): each instalment, and its Netticket ticket. */
function InstallmentFields({ installmentUsd, code, placeholder }: { installmentUsd: number | null; code: string | null; placeholder: string }) {
  return (
    <div className="grid grid-cols-[110px_minmax(0,1fr)] gap-2 rounded-lg bg-slate-50 p-2">
      <label className="flex flex-col gap-1 text-sm"><span className="font-medium">En deux fois</span><input name="installmentUsd" type="number" min={0} step={1} defaultValue={installmentUsd ? installmentUsd / 100 : ""} placeholder="USD × 2" className={input} /></label>
      <label className="flex flex-col gap-1 text-sm"><span className="font-medium">Code Netticket d&apos;un versement</span><input name="netticketInstallmentCode" defaultValue={code ?? ""} placeholder={placeholder} className={input} /></label>
    </div>
  );
}
