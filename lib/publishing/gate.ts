import { prisma } from "@/lib/db";

import { isOwnBrand } from "@/lib/production/mission";

import { stoppedConnector } from "./connectors";
import { type Route, accountRefFor, refusalMessage, routeFor } from "./port";
import type { GrantState, PublishingMode, PublishingNetwork } from "./registry";
import { syncRegistry } from "./server";
import { spgClient } from "./spg";

/**
 * The port's gate, called by each publication right before its connector
 * (lib/marketing/schedule.ts, lib/studio/publish-server.ts). Reads the
 * registry only: no token, no connection id, no call to any network.
 *
 * Fail-closed (direction 17/12): the registry decides every publication, so
 * a registry that cannot be read never lets one through.
 *
 * Migration policy, explicit: an account not yet in the registry is first
 * recorded by syncRegistry() (lib/publishing/server.ts), which turns the
 * uses that predate the registry into « proposed » grants Ben sees and can
 * refuse (CISSP Bootcamp and Bâtisseur IA on the platform's LinkedIn,
 * Facebook and Instagram; each brand on its own accounts). The decision is
 * then read from the registry like any other; an account still unknown is
 * refused.
 *
 * Another product's brand never goes out from here, whatever account is
 * connected (direction 19/12): its product posts through EBOS, which alone
 * decides. A second way out would publish the same video twice.
 */
type AccountRow = { ref: string; network: string; owner: string; mode: string; present: boolean; grants: { brandId: string; state: string }[] };

const readAccount = (ref: string): Promise<AccountRow | null> => prisma.publishingAccount.findUnique({ where: { ref }, include: { grants: { select: { brandId: true, state: true } } } });

export async function publishingRoute(input: { network: PublishingNetwork; brandId: string }): Promise<Route & { ref: string; message: string | null }> {
  let ref = accountRefFor({ ...input, ownInstagram: false });
  const out = (route: Route) => ({ ...route, ref, message: route.route === "local" ? null : route.route === "refused" ? refusalMessage(input.network, ref, route.why) : `Confiée à la SPG (${ref}) : pas de publication locale.` });
  if (!isOwnBrand(input.brandId)) return out({ route: "refused", why: "Cette marque publie par EBOS : son produit y envoie la publication, la direction y décide." });
  try {
    const ownInstagram = input.network === "instagram" ? Boolean(await prisma.socialConnection.findUnique({ where: { brandId_network: { brandId: input.brandId, network: "instagram" } }, select: { id: true } })) : false;
    ref = accountRefFor({ ...input, ownInstagram });
    let row = await readAccount(ref);
    if (!row) {
      // Explicit migration: record the connected accounts and their legacy uses (proposed grants), then decide from the registry.
      await syncRegistry();
      row = await readAccount(ref);
    }
    const account = row ? { ref: row.ref, network: row.network as PublishingNetwork, owner: row.owner, mode: row.mode as PublishingMode, present: row.present } : null;
    return out(routeFor(account, input.brandId, (row?.grants ?? []).map((g) => ({ brandId: g.brandId, state: g.state as GrantState })), { stopped: stoppedConnector(input.network), spgActive: spgClient() !== null }));
  } catch {
    // Fail-closed: without the registry, no publication goes out, whatever was decided before.
    return out({ route: "refused", why: "Registre des comptes illisible : aucune publication sans son contrôle. Réessayez quand la base répond." });
  }
}
