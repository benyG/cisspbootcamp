import { Clapperboard } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { AnimationEditor } from "@/components/admin/marketing/AnimationEditor";
import { minimaxEnabled } from "@/lib/minimax";
import { animationKit, expireStaleRenders, getAnimation, headlessRenderEnabled } from "@/lib/marketing/motion/server";

import { removeAnimation } from "../actions";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Animation · Marketing", robots: { index: false, follow: false } };

/** One motion-design video (Ben, 28/11): preview, words of each scene, MP4. */
export default async function AnimationPage({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) notFound();
  await expireStaleRenders();
  const animation = await getAnimation(id, { sync: true });
  if (!animation) notFound();
  const kit = await animationKit(animation);

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-5 py-8">
      <Link href="/admin/marketing" className="text-sm text-muted">← Marketing</Link>
      <h1 className="mt-3 flex items-center gap-2 text-2xl font-bold"><Clapperboard className="size-6 shrink-0 text-accent" aria-hidden />Animation n° {animation.id}</h1>
      <p className="mt-1 text-sm text-muted">
        {animation.external ? `Production pour ${kit.signature} (mission, jamais publiée ici)` : animation.kind === "ia" ? "Bâtisseur IA" : "CISSP Bootcamp"}
        {animation.postId ? ` · post n° ${animation.postId}` : ""}
        {animation.createdBy !== "admin" ? ` · commandée par ${animation.createdBy.replace(/^mcp:/, "l'agent ")}` : ""}
      </p>
      <AnimationEditor initial={animation} kit={kit} headless={headlessRenderEnabled()} footage={!animation.external && (minimaxEnabled() || animation.clips.length > 0)} />
      <form action={removeAnimation} className="mt-8"><input type="hidden" name="id" value={animation.id} /><button className="text-sm text-red-800 underline">Supprimer cette animation</button></form>
    </main>
  );
}
