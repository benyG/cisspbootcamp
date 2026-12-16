import { redirect } from "next/navigation";

/** The automatic pilot lives in Pilotage › Équipe IA since 16/12: old links still land on it. */
export default function PilotPage() {
  redirect("/admin/equipe#pilote");
}
