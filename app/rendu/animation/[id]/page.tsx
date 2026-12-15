import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { AutoRender } from "@/components/admin/marketing/AutoRender";
import { getAnimation, motionKit, verifyRenderToken } from "@/lib/marketing/motion/server";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Rendu", robots: { index: false, follow: false } };

/**
 * The headless render (Ben, 28/11): the GitHub workflow opens this page in
 * Chrome with a render token valid 45 minutes for one animation; the page
 * encodes the MP4 and uploads it. Nothing is shown without the token.
 */
export default async function RenderPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ t?: string }> }) {
  const id = Number((await params).id);
  const { t } = await searchParams;
  if (!Number.isInteger(id) || id <= 0 || !verifyRenderToken(id, t)) notFound();
  const animation = await getAnimation(id);
  if (!animation) notFound();
  return <AutoRender id={id} token={t!} storyboard={animation.storyboard} kit={motionKit(animation.kind, animation.storyboard.brand)} format={animation.format} />;
}
