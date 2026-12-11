import { describe, expect, it } from "vitest";

import { oauthOrigin } from "@/lib/oauth-origin";

describe("adresse de retour OAuth (Ben, 11/12)", () => {
  it("garde l'adresse sans www enregistrée chez Google et LinkedIn", () => {
    expect(oauthOrigin("https://www.cisspbootcamp.online")).toBe("https://cisspbootcamp.online");
    expect(oauthOrigin("https://cisspbootcamp.online")).toBe("https://cisspbootcamp.online");
  });

  it("ne touche ni au local ni aux aperçus", () => {
    expect(oauthOrigin("http://localhost:3000")).toBe("http://localhost:3000");
    expect(oauthOrigin("https://cisspbootcamp-git-x.vercel.app")).toBe("https://cisspbootcamp-git-x.vercel.app");
  });
});
