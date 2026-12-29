import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { AdminUsersPageClient } from "@/components/AdminUsersPageClient";

export const dynamic = "force-dynamic";

export default async function AdminUsersPage() {
  const session = await getSession();
  if (!session) {
    redirect("/login?next=/admin/users");
  }
  if (session.role !== "ADMIN") {
    redirect("/contests");
  }

  return <AdminUsersPageClient currentAdminId={session.id} />;
}
