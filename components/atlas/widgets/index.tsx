"use client";

import dynamic from "next/dynamic";
import type { ComponentType } from "react";

/** What can be handled, floor by floor: a page only downloads its own. */
const FLOORS: Record<string, ComponentType<{ name: string }>> = {
  "gouvernance-a": dynamic(() => import("./gouvernance-a")),
  "gouvernance-b": dynamic(() => import("./gouvernance-b")),
  "actifs-a": dynamic(() => import("./actifs-a")),
  "actifs-b": dynamic(() => import("./actifs-b")),
  "architecture-a": dynamic(() => import("./architecture-a")),
  "architecture-b": dynamic(() => import("./architecture-b")),
  "architecture-c": dynamic(() => import("./architecture-c")),
  "reseau-a": dynamic(() => import("./reseau-a")),
  "reseau-b": dynamic(() => import("./reseau-b")),
  "reseau-c": dynamic(() => import("./reseau-c")),
  "evaluation-a": dynamic(() => import("./evaluation-a")),
  "evaluation-b": dynamic(() => import("./evaluation-b")),
  "operations-a": dynamic(() => import("./operations-a")),
  "operations-b": dynamic(() => import("./operations-b")),
  "operations-c": dynamic(() => import("./operations-c")),
  "logiciel-a": dynamic(() => import("./logiciel-a")),
  "logiciel-b": dynamic(() => import("./logiciel-b")),
};

export function Widget({ floor, name }: { floor: string; name: string }) {
  const Floor = FLOORS[floor];
  return Floor ? <Floor name={name} /> : null;
}
