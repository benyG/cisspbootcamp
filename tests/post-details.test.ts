import { describe, expect, it } from "vitest";

import { postEvents } from "@/lib/marketing/calendar";
import { type PostDetailsRow, linkInText, postDetails, postStatus, rebuiltLink, stateWhere } from "@/lib/marketing/post-details";

const app = "https://www.cisspbootcamp.online";
const link = `${app}/scanner?utm_source=linkedin&utm_medium=social&utm_campaign=cohorte-7&utm_content=li-a1b2c3`;
const row = (over: Partial<PostDetailsRow> = {}): PostDetailsRow => ({
  id: 55, cohortId: 7, channel: "linkedin", destination: "scanner", code: "li-a1b2c3", topic: "Arbitrage cyber", pillar: "audit", format: "standard",
  text: `Première ligne.\n\nDeuxième paragraphe, plus long.\n\nFaites l'analyse : ${link}.`, autoDraft: false, createdAt: new Date("2026-12-10T08:00:00Z"),
  scheduledFor: new Date("2026-12-22T13:00:00Z"), publishedAt: null, publishError: null, linkedinUrn: null, media: "photo", scheduledImageId: 91, scheduledAnimationId: null,
  ...over,
});

describe("post details (Ben, 19/12: Claude reads a post whole to fix it)", () => {
  it("gives the whole text, the tracked link as written, the channel, the date and the visual", () => {
    const d = postDetails(row(), app, [{ id: 91, headline: "Du risque technique à l'arbitrage cyber" }]);
    expect(d.postId).toBe(55);
    expect(d.texte).toContain("Deuxième paragraphe, plus long.");
    expect(d.lienSuivi).toBe(link);
    expect(d.lienDansLeTexte).toBe(true);
    expect(d.canal).toBe("linkedin");
    expect(d.statut).toBe("programmé");
    expect(d.date).toBe("2026-12-22T13:00:00.000Z");
    expect(d.visuel).toEqual({ imageId: 91, animationId: null, support: "photo", titresDesVisuels: [{ imageId: 91, titre: "Du risque technique à l'arbitrage cyber" }] });
    expect(d.modifiable).toBe(true);
    expect(d.pourModifier).toContain("edit_post");
  });

  it("takes the link carrying the post's code, not another link, and drops trailing punctuation", () => {
    expect(linkInText(`Voir https://exemple.org/page puis ${link}.`, "li-a1b2c3")).toBe(link);
    expect(linkInText(`(${link})`, "li-a1b2c3")).toBe(link);
    expect(linkInText("Aucun lien ici.", "li-a1b2c3")).toBeNull();
  });

  it("rebuilds the tracked link when the text lost it, and says to put it back", () => {
    const d = postDetails(row({ text: "Un texte sans son lien." }), app);
    expect(d.lienDansLeTexte).toBe(false);
    expect(d.lienSuivi).toBe(link);
    expect(d.pourModifier).toContain("li-a1b2c3");
    expect(rebuiltLink(app, { channel: "inconnu", cohortId: 7, code: "x", destination: "scanner" })).toBeNull();
  });

  it("names each state, and a published post is no longer editable", () => {
    expect(postStatus(row({ scheduledFor: null }))).toBe("brouillon");
    expect(postStatus(row({ scheduledFor: null, autoDraft: true }))).toBe("brouillon proposé");
    expect(postStatus(row({ publishError: "Jeton LinkedIn expiré" }))).toBe("échec de publication");
    expect(postStatus(row({ publishError: "À reprogrammer : prévu le 2026-12-20, il n'est pas parti ce jour-là." }))).toBe("à reprogrammer");
    const published = postDetails(row({ publishedAt: new Date("2026-12-15T10:00:00Z") }), app);
    expect(published.statut).toBe("publié");
    expect(published.date).toBe("2026-12-15T10:00:00.000Z");
    expect(published.modifiable).toBe(false);
  });

  it("filters by state as the tool offers it", () => {
    expect(stateWhere("a_publier")).toEqual({ publishedAt: null, linkedinUrn: null });
    expect(stateWhere("brouillons")).toEqual({ publishedAt: null, linkedinUrn: null, scheduledFor: null });
    expect(stateWhere("programmes")).toEqual({ publishedAt: null, linkedinUrn: null, scheduledFor: { not: null } });
    expect(stateWhere("tous")).toEqual({});
  });

  it("the communication calendar carries each post's id", () => {
    const { events } = postEvents([{ id: 55, channel: "linkedin", topic: "Sujet", text: "Texte", scheduledFor: new Date("2026-12-22T13:00:00Z"), publishedAt: null, publishError: null, linkedinUrn: null }]);
    expect(events[0]?.postId).toBe(55);
  });
});
