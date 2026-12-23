import Link from "next/link";

import { JsonLd } from "@/components/seo/JsonLd";
import { ATLAS_PATH, searchEntries } from "@/lib/atlas";
import { env } from "@/lib/env";
import { CISSP_SITE, breadcrumbLd } from "@/lib/seo";

import { SearchBox } from "./controls";

/** Where we are, how to go back up, and the search. */
export function Crumbs({ path }: { path: { name: string; href: string }[] }) {
  const all = [{ name: "Le siège", href: ATLAS_PATH }, ...path];
  const origin = env.NEXT_PUBLIC_APP_URL;
  return (
    <div className="at-bar">
      <JsonLd data={breadcrumbLd([{ name: CISSP_SITE, url: `${origin}/` }, ...all.map((c) => ({ name: c === all[0] ? "Programme CISSP" : c.name, url: `${origin}${c.href}` }))])} />
      <nav aria-label="Fil d’Ariane"><ol>{all.map((c, i) => <li key={c.href}>{i === all.length - 1 ? <span aria-current="page">{c.name}</span> : <Link href={c.href}>{c.name}</Link>}</li>)}</ol></nav>
      <SearchBox entries={searchEntries()} />
    </div>
  );
}
