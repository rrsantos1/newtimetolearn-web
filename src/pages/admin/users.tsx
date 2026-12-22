import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { RoleBasedLayout } from "@/components/layout/RoleBasedLayout";
import { useTranslation } from "@/hooks/useTranslation";
import { AdminUsersTable } from "@/modules/users/components/AdminUsersTable";

export default function AdminUsersPage() {
  const { t } = useTranslation();

  return (
    <RoleBasedLayout
      area="admin"
      allowedRoles={["ADMIN"]}
      title={t("adminHome.users")}
      description={t("adminHome.usersDescription")}
    >
      <div className="mb-6">
        <Link
          href="/admin"
          className="inline-flex min-h-10 items-center gap-2 text-sm font-medium text-muted hover:text-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
        >
          <ArrowLeft size={16} aria-hidden="true" />
          {t("systemLogs.back")}
        </Link>
      </div>

      <section className="rounded-2xl border border-border bg-surface p-4 shadow-sm sm:p-6">
        <AdminUsersTable />
      </section>
    </RoleBasedLayout>
  );
}
