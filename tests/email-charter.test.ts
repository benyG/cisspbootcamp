import { describe, expect, it } from "vitest";

import { brandOf, brandedHtml, parseEmail, titleOf } from "@/lib/messaging/branded";

/** The e-mail charter (Ben, 13/12/2026): plain text in, branded HTML out. */

const TEXT = [
  "Bonjour Awa,",
  "",
  "Votre appel est confirmé :",
  "- Mardi 6 janvier, 18 h 30",
  "- Google Meet",
  "",
  "Rejoindre l’appel : https://meet.google.com/abc",
  "",
  "Changer l’horaire : https://www.cisspbootcamp.online/rdv/xyz",
  "",
  "Ben <coach>",
  "",
  "—",
  "Pour ne plus recevoir de messages : https://www.cisspbootcamp.online/desinscription/tok",
].join("\n");

describe("charte des e-mails", () => {
  it("reconnaît la marque à l'expéditeur", () => {
    expect(brandOf("Bâtisseur IA · Services ExamBoot")).toBe("ia");
    expect(brandOf(undefined)).toBe("cissp");
  });

  it("retire la marque du titre", () => {
    expect(titleOf("Votre diagnostic d’autonomie · Bâtisseur IA")).toBe("Votre diagnostic d’autonomie");
  });

  it("fait de la première action un bouton, des suivantes des liens, et sort la désinscription vers le pied", () => {
    const { blocks, unsubscribe } = parseEmail(TEXT);
    expect(blocks.map((b) => b.kind)).toEqual(["p", "p", "list", "button", "link", "p"]);
    expect(blocks[3]).toEqual({ kind: "button", label: "Rejoindre l’appel", url: "https://meet.google.com/abc" });
    expect(unsubscribe).toBe("https://www.cisspbootcamp.online/desinscription/tok");
  });

  it("habille CISSP en vert et Bâtisseur IA avec le jaune réservé au bouton", () => {
    const cissp = brandedHtml({ text: TEXT, subject: "Votre appel est confirmé", brand: "cissp" });
    expect(cissp).toContain("CISSP Bootcamp");
    expect(cissp).toContain('bgcolor="#0F8E73"');
    expect(cissp).toContain("Se désinscrire");
    expect(cissp).not.toContain("#F5B700");
    const ia = brandedHtml({ text: TEXT, subject: "Votre diagnostic · Bâtisseur IA", brand: "ia" });
    expect(ia).toContain('bgcolor="#F5B700"');
    expect(ia).toContain("text-transform:uppercase");
    expect(ia).toContain("batisseur-ia.com");
  });

  it("échappe le texte : aucun HTML injecté ne passe", () => {
    const html = brandedHtml({ text: "Bonjour <script>alert(1)</script>", subject: "Test", brand: "cissp" });
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;");
  });
});
