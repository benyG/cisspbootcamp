import type { ReactNode } from "react";

import { AdminShell } from "@/components/admin/AdminShell";

/** Every admin page gets the permanent menu (Ben, 10/12): sidebar on a computer, bottom bar on a phone. */
export default function AdminLayout({ children }: { children: ReactNode }) {
  return <AdminShell>{children}</AdminShell>;
}
