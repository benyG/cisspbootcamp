import { isBuiltinBrand } from "@/lib/brand-kit/builtin";
import { prisma } from "@/lib/db";

import { stoppedConnector } from "./connectors";
import { type Route, accountRefFor, refusalMessage, routeFor } from "./port";
import { loadPublisher } from "./publisher";
import { type GrantState, type PublishingNetwork, modeOf } from "./registry";
import { syncRegistry } from "./server";

/**
 * The port's gate, called by each publication right before its connector
 * (lib/marketing/schedule.ts, lib/admin-ops/sensitive.ts,
 * lib/studio/publish-server.ts). It reads the site's switch first (EBOS, or
 * this site as a backup: publisher.ts), then the registry: no token, no
 * connection id, no call to any network.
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
 * connected (direction 19/12): its product publishes through EBOS. A second
 * way out would publish the same content twice.
 */
type AccountRow = { ref: string; network: string; owner: string; mode: string; present: boolean; grants: { brandId: string; state: string }[] };

const readAccount = (ref: string): Promise<AccountRow | null> => prisma.publishingAccount.findUnique({ where: { ref }, include: { grants: { select: { brandId: true, state: true } } } });

export async function publishingRoute(input: { network: PublishingNetwork; brandId: string }): Promise<Route & { ref: string; message: string | null }> {
  let ref = accountRefFor({ ...input, ownInstagram: false });
  const out = (route: Route) => ({ ...route, ref, message: route.route === "local" ? null : route.route === "refused" ? refusalMessage(input.network, ref, route.why) : "EBOS publie : rien ne part de ce site." });
  if (!isBuiltinBrand(input.brandId)) return out({ route: "refused", why: "Cette marque publie par EBOS : son produit y envoie la publication." });
  try {
    const { publisher } = await loadPublisher();
    const ownInstagram = input.network === "instagram" ? Boolean(await prisma.socialConnection.findUnique({ where: { brandId_network: { brandId: input.brandId, network: "instagram" } }, select: { id: true } })) : false;
    ref = accountRefFor({ ...input, ownInstagram });
    let row = await readAccount(ref);
    if (!row && publisher === "site") {
      // Explicit migration: record the connected accounts and their legacy uses (proposed grants), then decide from the registry.
      await syncRegistry();
      row = await readAccount(ref);
    }
    const account = row ? { ref: row.ref, network: row.network as PublishingNetwork, owner: row.owner, mode: modeOf(row.mode), present: row.present } : null;
    return out(routeFor(account, input.brandId, (row?.grants ?? []).map((g) => ({ brandId: g.brandId, state: g.state as GrantState })), { publisher, stopped: stoppedConnector(input.network) }));
  } catch {
    // Fail-closed: without the registry, no publication goes out, whatever was decided before.
    return out({ route: "refused", why: "Registre des comptes illisible : aucune publication sans son contrôle. Réessayez quand la base répond." });
  }
}
