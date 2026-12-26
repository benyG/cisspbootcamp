import type { StageItem, Wire } from "../types";

export const NETWORKS = ["linkedin", "facebook", "x", "whatsapp"] as const;
export type Network = (typeof NETWORKS)[number];

/** One message per network. "{lien}" is where the page's address goes. */
export type ShareTexts = Record<Network, string>;

/** What a page shows when it is shared: its picture and the messages that go with it. */
export type Share = ShareTexts & {
  /** Two sentences on the picture; the first one is in yellow. */
  hook: [string, string];
  ask: string;
  /** The button drawn on the picture. */
  cta: string;
  /** One frozen moment of the little theatre. Only x from 30 to 370 is in the picture. */
  scene: { items: StageItem[]; wires?: Wire[] };
};
