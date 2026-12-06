import { useEffect, useState } from "react";
import Link from "next/link";
import { Plus, Users } from "lucide-react";
import { RoleBasedLayout } from "@/components/layout/RoleBasedLayout";
import { useTranslation } from "@/hooks/useTranslation";
import { listClassrooms } from "@/modules/classrooms/services/classroomService";
import type { Classroom } from "@/modules/classrooms/types/classroom.types";

export default function TeacherClassroomsPage() {
  const { t } = useTranslation();
  const [classrooms, setClassrooms] = useState<Classroom[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    let mounted = true;
    async function load(): Promise<void> {
      try {
        const data = await listClassrooms();
        if (mounted) setClassrooms(data);
      } catch {
        if (mounted) setError(t("classrooms.loadError"));
      } finally {
        if (mounted) setLoading(false);
      }
    }
    void load();
    return () => {
      mounted = false;
    };
  }, [t]);
  return (
    <RoleBasedLayout
      area="teacher"
      allowedRoles={["TEACHER"]}
      title={t("classrooms.title")}
      description={t("classrooms.description")}
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/teacher/classrooms/new"
            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-white"
            style={{ color: "var(--primary-foreground)" }}
          >
            <Plus size={17} aria-hidden="true" /> {t("classrooms.create")}
          </Link>
        </div>
        {error && (
          <p
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800"
          >
            {error}
          </p>
        )}
        {loading ? (
          <p className="text-sm text-muted">{t("classrooms.loading")}</p>
        ) : classrooms.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-surface p-8 text-center">
            <Users
              size={32}
              className="mx-auto text-muted"
              aria-hidden="true"
            />
            <p className="mt-3 text-sm text-muted">{t("classrooms.empty")}</p>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {classrooms.map((classroom) => (
              <article
                key={classroom.id}
                className="rounded-2xl border border-border bg-surface p-5"
              >
                <div className="flex items-start justify-between gap-3">
                  <h2 className="font-semibold text-dark">{classroom.name}</h2>
                  <span className="rounded-full bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary">
                    {classroom.students.length}{" "}
                    {t("classrooms.students").toLowerCase()}
                  </span>
                </div>
                {classroom.description && (
                  <p className="mt-2 text-sm text-muted">
                    {classroom.description}
                  </p>
                )}
                <Link
                  href={`/teacher/classrooms/${classroom.id}`}
                  className="mt-5 inline-flex min-h-10 items-center text-sm font-semibold text-primary hover:underline"
                >
                  {t("classrooms.open")}
                </Link>
              </article>
            ))}
          </div>
        )}
      </div>
    </RoleBasedLayout>
  );
}