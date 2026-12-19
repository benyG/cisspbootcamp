import { headers } from "next/headers";

import { prisma } from "@/lib/db";
import { currentVisitorId } from "@/lib/tracking/server";

export type FirstTouch = { utmSource?: string | null; utmMedium?: string | null; utmCampaign?: string | null; utmContent?: string | null };

/**
 * The campaign that brought the person making this request, for a new lead
 * whose form does not carry it (a call booked directly, an order, a company
 * request): their first event with a campaign, else the address of the page
 * they are on. Empty when unknown; never throws.
 */
export async function firstTouch(): Promise<FirstTouch> {
  try {
    const visitorId = await currentVisitorId();
    const event = visitorId
      ? await prisma.funnelEvent.findFirst({
          where: { visitorId, utmSource: { not: null } },
          orderBy: { createdAt: "asc" },
          select: { utmSource: true, utmMedium: true, utmCampaign: true, utmContent: true },
        })
      : null;
    if (event) return event;
    const params = new URL((await headers()).get("referer") ?? "").searchParams;
    const read = (key: string) => params.get(key)?.slice(0, 120) || null;
    const utmSource = read("utm_source");
    return utmSource ? { utmSource, utmMedium: read("utm_medium"), utmCampaign: read("utm_campaign"), utmContent: read("utm_content") } : {};
  } catch {
    return {};
  }
}
