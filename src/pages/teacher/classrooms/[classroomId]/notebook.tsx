import { useEffect, useState } from "react";
import { useRouter } from "next/router";
import { RoleBasedLayout } from "@/components/layout/RoleBasedLayout";
import { NotebookWorkspace } from "@/modules/notebooks/components/NotebookWorkspace";
import { getClassroom } from "@/modules/classrooms/services/classroomService";
import { useTranslation } from "@/hooks/useTranslation";

export default function TeacherClassroomNotebookPage() {
  const router = useRouter();
  const { t } = useTranslation();
  const classroomId = typeof router.query.classroomId === "string" ? router.query.classroomId : "";
  const [classroomName, setClassroomName] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!router.isReady || !classroomId) return;
    let mounted = true;
    async function load(): Promise<void> {
      try {
        const classroom = await getClassroom(classroomId);
        if (mounted) setClassroomName(classroom.name);
      } catch {
        if (mounted) setError(t("classrooms.notFound"));
      }
    }
    void load();
    return () => { mounted = false; };
  }, [classroomId, router.isReady, t]);

  return (
    <RoleBasedLayout area="teacher" allowedRoles={["TEACHER"]} title={classroomName || t("notebook.teacher.title")} description={t("notebook.teacher.description")}>
      {error ? <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">{error}</p> : router.isReady && classroomId ? <NotebookWorkspace relationshipId={classroomId} mode="teacher" /> : <p className="text-sm text-muted">{t("notebook.loading")}</p>}
    </RoleBasedLayout>
  );
}
