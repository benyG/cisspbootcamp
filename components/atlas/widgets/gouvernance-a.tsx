"use client";

import type { ReactNode } from "react";

const WIDGETS: Record<string, () => ReactNode> = {};

export default function Widgets({ name }: { name: string }) {
  const One = WIDGETS[name];
  return One ? <One /> : null;
}
