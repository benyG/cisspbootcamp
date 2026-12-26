"use client";

import { useState } from "react";

import { NETWORKS, type Network, type ShareTexts } from "@/lib/atlas/share/types";
import { track } from "@/lib/tracking/client";

/**
 * LinkedIn and Facebook take the address and nothing else: the message is
 * copied, the person pastes it. X and WhatsApp open with the message written.
 */
const WAYS: Record<Network, { name: string; paste: boolean; open: (address: string, text: string) => string; icon: string }> = {
  linkedin: { name: "LinkedIn", paste: true, open: (a) => `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(a)}`, icon: "M4.98 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM3 9.8h4V21H3zM9.5 9.8h3.8v1.6c.6-1 1.900-1.900 3.800-1.900 3.900 0 4.600 2.400 4.600 5.600V21h-4v-5.200c0-1.300 0-2.900-1.800-2.900s-2.400 1.400-2.400 2.800V21h-4z" },
  facebook: { name: "Facebook", paste: true, open: (a) => `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(a)}`, icon: "M14 22v-8.500h2.900l.5-3.500H14V7.800c0-1 .4-1.800 1.900-1.800h1.700V2.900C17.200 2.800 16.200 2.700 15.100 2.700c-2.700 0-4.500 1.600-4.500 4.600V10H7.600v3.500h3V22z" },
  x: { name: "X", paste: false, open: (_, t) => `https://twitter.com/intent/tweet?text=${encodeURIComponent(t)}`, icon: "M17.700 3h3.300l-7.200 8.200L22.300 21h-6.600l-5.200-6.800L4.600 21H1.300l7.700-8.800L.900 3h6.800l4.700 6.200zM16.500 19.100h1.800L6.700 4.800h-2z" },
  whatsapp: { name: "WhatsApp", paste: false, open: (_, t) => `https://wa.me/?text=${encodeURIComponent(t)}`, icon: "M12 2a10 10 0 0 0-8.600 15L2 22l5.200-1.400A10 10 0 1 0 12 2zm5 13.900c-.2.600-1.200 1.200-1.700 1.200-.5.100-1 .200-3.200-.700-2.700-1.100-4.400-3.900-4.500-4-.1-.200-1.100-1.400-1.100-2.700s.7-1.900.9-2.200c.2-.2.500-.3.700-.3h.5c.2 0 .4 0 .6.500l.8 1.900c.1.200.1.300 0 .500l-.7.900c-.1.100-.3.300-.1.600.2.300.7 1.200 1.600 1.900 1.100 1 2 1.300 2.300 1.400.3.100.4.100.6-.1l.8-1c.2-.3.4-.2.600-.1l1.900.9c.3.100.5.200.5.300.1.100.1.600-.1 1.100z" },
};

/** Four buttons, each with the message written for its network. */
export function ShareBar({ address, texts, label }: { address: string; texts: ShareTexts; label: string }) {
  const [said, setSaid] = useState<{ network: Network; copied: boolean }>();
  const share = (network: Network) => {
    const way = WAYS[network], link = way.open(address, texts[network]);
    track("cta_click", { label: `programme-partage-${label}-${network}`, target: link.split("?")[0] });
    // The copy starts first: once the other window is in front, the browser no longer allows it.
    const copy = way.paste ? (navigator.clipboard?.writeText(texts[network]) ?? Promise.reject(new Error("no clipboard"))) : undefined;
    window.open(link, "_blank", "noopener,noreferrer");
    if (copy) copy.then(() => setSaid({ network, copied: true }), () => setSaid({ network, copied: false }));
    else setSaid(undefined);
  };
  return (
    <div className="at-share" role="group" aria-label="Partager cette page">
      <b>Partager</b>
      {NETWORKS.map((n) => <button key={n} type="button" data-network={n} onClick={() => share(n)}><svg viewBox="0 0 24 24" aria-hidden focusable="false"><path d={WAYS[n].icon} /></svg>{WAYS[n].name}</button>)}
      <div aria-live="polite">
        {said && (said.copied
          ? <p>Votre message est copié. Collez-le dans la fenêtre {WAYS[said.network].name}, puis publiez.</p>
          : <><p>Copiez ce message, puis collez-le dans la fenêtre {WAYS[said.network].name}.</p><textarea readOnly rows={8} aria-label="Message à copier" value={texts[said.network]} onFocus={(e) => e.currentTarget.select()} /></>)}
      </div>
    </div>
  );
}
