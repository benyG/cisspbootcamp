import { prisma } from "@/lib/db";

import { stoppedConnector } from "./connectors";
import { type Route, accountRefFor, refusalMessage, routeFor } from "./port";
import { spgClient } from "./spg";
import type { GrantState, PublishingMode, PublishingNetwork } from "./registry";

/**
 * The port's gate, called by each publication right before its connector
 * (lib/marketing/schedule.ts, lib/studio/publish-server.ts). Reads the
 * registry only: no token, no connection id, no call to any network.
 */
export async function publishingRoute(input: { network: PublishingNetwork; brandId: string }): Promise<Route & { ref: string; message: string | null }> {
  let ref = accountRefFor({ ...input, ownInstagram: false });
  try {
    const ownInstagram = input.network === "instagram" ? Boolean(await prisma.socialConnection.findUnique({ where: { brandId_network: { brandId: input.brandId, network: "instagram" } }, select: { id: true } })) : false;
    ref = accountRefFor({ ...input, ownInstagram });
    const row = await prisma.publishingAccount.findUnique({ where: { ref }, include: { grants: { select: { brandId: true, state: true } } } });
    const account = row ? { ref: row.ref, network: row.network as PublishingNetwork, owner: row.owner, mode: row.mode as PublishingMode, present: row.present } : null;
    const route = routeFor(account, input.brandId, (row?.grants ?? []).map((g) => ({ brandId: g.brandId, state: g.state as GrantState })), { stopped: stoppedConnector(input.network), spgActive: spgClient() !== null });
    return { ...route, ref, message: route.route === "local" ? null : route.route === "refused" ? refusalMessage(input.network, ref, route.why) : `Confiée à la SPG (${ref}) : pas de publication locale.` };
  } catch {
    // The registry cannot be read (table not migrated yet, base unreachable): publishing stays as before it, connector state still applies.
    const stopped = stoppedConnector(input.network);
    if (stopped) return { route: "refused", why: stopped, ref, message: refusalMessage(input.network, ref, stopped) };
    return { route: "local", why: "Registre illisible : publication comme avant le registre.", ref, message: null };
  }
}
