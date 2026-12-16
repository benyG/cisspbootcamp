import { redirect } from "next/navigation";

/** The playbooks live in Pilotage › Règles since 16/12: old links still land on them. */
export default function PlaybooksPage() {
  redirect("/admin/garde-fous#playbooks");
}
