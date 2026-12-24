import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";

import { ExamBootError, examBootEnabled } from "@/lib/examboot/client";
import { programmeHistory, programmeTest } from "@/lib/examboot/programme";
import { PROGRAMME_KINDS } from "@/lib/examboot/programme-shared";
import { VISITOR_COOKIE, VISITOR_COOKIE_DAYS, newVisitorId } from "@/lib/tracking/server";

export const dynamic = "force-dynamic";

const domain = z.coerce.number().int().min(1).max(8);
const bodySchema = z.object({ domain, kind: z.enum(PROGRAMME_KINDS) });

/** Creates (or opens again) the visitor's five questions on one domain. The ExamBoot key never leaves this server. */
export async function POST(request: NextRequest) {
  if (!examBootEnabled()) return NextResponse.json({ error: "disabled" }, { status: 404 });
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "invalid" }, { status: 400 });
  const existing = request.cookies.get(VISITOR_COOKIE)?.value ?? null;
  const visitorId = existing ?? newVisitorId();
  try {
    const response = NextResponse.json(await programmeTest({ ...parsed.data, visitorId }));
    if (!existing) response.cookies.set(VISITOR_COOKIE, visitorId, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: VISITOR_COOKIE_DAYS * 24 * 60 * 60 });
    return response;
  } catch (error) {
    console.error("[examboot] création impossible", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "creation_failed" }, { status: error instanceof ExamBootError && error.status === 429 ? 429 : 502 });
  }
}

/** What this visitor last did on the domain, to show the score again when they come back. */
export async function GET(request: NextRequest) {
  if (!examBootEnabled()) return NextResponse.json({ error: "disabled" }, { status: 404 });
  const parsed = domain.safeParse(request.nextUrl.searchParams.get("d"));
  if (!parsed.success) return NextResponse.json({ error: "invalid" }, { status: 400 });
  return NextResponse.json(await programmeHistory(parsed.data, request.cookies.get(VISITOR_COOKIE)?.value ?? null), { headers: { "cache-control": "no-store" } });
}
