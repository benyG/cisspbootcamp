"use client";

import { useState, useTransition } from "react";

import { savePostMedia } from "@/app/admin/marketing/actions";
import { MEDIA, MEDIA_KEYS, type Media } from "@/lib/marketing/attribution";

/** « Publié avec » (Ben, 07/12): saved as soon as it changes, so the results know which support brought the prospects. */
export function MediaPicker({ postId, initial }: { postId: number; initial: Media | null }) {
  const [value, setValue] = useState<string>(initial ?? "");
  const [pending, run] = useTransition();
  return (
    <label className="inline-flex items-center gap-1.5 text-sm">
      <span className="text-muted">Publié avec</span>
      <select
        value={value}
        disabled={pending}
        onChange={(e) => {
          const next = e.target.value;
          setValue(next);
          run(async () => { await savePostMedia({ postId, media: next ? (next as Media) : null }); });
        }}
        className="rounded-lg border border-line bg-white px-2 py-1 text-sm"
      >
        <option value="">—</option>
        {MEDIA_KEYS.map((m) => <option key={m} value={m}>{MEDIA[m]}</option>)}
      </select>
    </label>
  );
}
