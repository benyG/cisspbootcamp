import { SIDE, moment } from "@/lib/atlas/share/scene";
import type { Share } from "@/lib/atlas/share/types";

import { StagePicture } from "./stage";

/** The picture of a shared page, 1200 by 630. Photographed by scripts/programme-share-cards.tsx, never sent to a visitor as such. */
export function ShareCard({ kicker, share }: { kicker: string; share: Share }) {
  const { ask, cta, scene } = share;
  // A hyphen is never a place to cut, and one sentence in two colours runs on.
  const [first, second] = share.hook.map((t) => t.replace(/-(?=\p{L})/gu, "-\u2060"));
  const two = /[.!?»…]$/.test(first);
  return (
    <div className="card">
      <div className="card-text">
        <p className="card-kicker">{kicker}</p>
        <div><h1 data-two={two || undefined}><b>{first}</b> <span>{second}</span></h1><p className="card-ask">{ask}</p></div>
        <p className="card-site">
          <svg width="44" height="44" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#14324F" /><path d="M44.02 19.98 A17 17 0 1 0 44.02 44.02" fill="none" stroke="#F7F8F6" strokeWidth="7" /><circle cx="44.02" cy="19.98" r="5.5" fill="#17B890" /></svg>
          cisspbootcamp.online
        </p>
      </div>
      <div className="card-scene"><StagePicture items={scene.items} frames={moment(scene)} step={0} side={SIDE} /></div>
      <p className="card-cta">{cta}</p>
    </div>
  );
}

export const CARD_CSS = `
.card{width:1200px;height:630px;background:#071A33;color:#F7F8F6;font-family:In;position:relative;overflow:hidden}
.card-text{position:absolute;left:56px;top:44px;bottom:48px;width:480px;display:flex;flex-direction:column;justify-content:space-between}
.card-kicker{font-size:23px;font-weight:600;color:#9FB0C2;width:1080px}
.card h1{font:800 66px/1.05 IT;letter-spacing:-.025em;word-spacing:.04em;text-wrap:balance}.card h1 b{color:#F9B93C;font-weight:800}.card h1[data-two]>*{display:block;text-wrap:balance}
.card-ask{font-size:29px;font-weight:600;margin-top:22px;line-height:1.3;text-wrap:balance}
.card-site{display:flex;align-items:center;gap:13px;font-size:24px;font-weight:600}
.card-scene{position:absolute;left:548px;top:96px;width:604px;height:408px;border-radius:26px;overflow:hidden}
.card-scene .at-stage{position:absolute;height:408px;width:auto;left:50%;transform:translateX(-50%);border-radius:0;max-width:none}
.card-cta{position:absolute;right:48px;bottom:44px;background:#17B890;color:#071A33;font-weight:800;font-size:25px;border-radius:14px;padding:13px 24px}`;
