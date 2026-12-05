import { useEffect, useState } from "react";
import Link from "next/link";
import { RoleBasedLayout } from "@/components/layout/RoleBasedLayout";
import { NotebookWorkspace } from "@/modules/notebooks/components/NotebookWorkspace";
import { listStudentRelationships } from "@/modules/teacher-students/services/teacherStudentService";
import type { TeacherStudentRelationship } from "@/modules/teacher-students/types/teacherStudent.types";
import { listStudentClassrooms } from "@/modules/classrooms/services/classroomService";
import type { Classroom } from "@/modules/classrooms/types/classroom.types";
import { useTranslation } from "@/hooks/useTranslation";

interface StudentNotebookChoice {
  id: string;
  label: string;
  isShared: boolean;
}

export default function StudentNotebookPage() {
  const { t } = useTranslation();
  const [choices, setChoices] = useState<StudentNotebookChoice[]>([]);
  const [selectedNotebookId, setSelectedNotebookId] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let isMounted = true;
    async function loadNotebooks(): Promise<void> {
      try {
        const [relationships, classrooms]: [TeacherStudentRelationship[], Classroom[]] = await Promise.all([
          listStudentRelationships(),
          listStudentClassrooms(),
        ]);
        const classroomRelationshipIds = new Set(
          classrooms.flatMap((classroom) => classroom.students.map((student) => student.relationshipId)),
        );
        const classroomChoices = classrooms.map((classroom) => ({
          id: classroom.id,
          label: classroom.name,
          isShared: true,
        }));
        const individualChoices = relationships
          .filter((relationship) => relationship.status === "ACTIVE" && !classroomRelationshipIds.has(relationship.id))
          .map((relationship) => ({
            id: relationship.id,
            label: relationship.teacher.name,
            isShared: false,
          }));
        const availableChoices = [...classroomChoices, ...individualChoices];
        if (isMounted) {
          setChoices(availableChoices);
          setSelectedNotebookId((current) => availableChoices.some((choice) => choice.id === current)
            ? current
            : availableChoices[0]?.id ?? "");
        }
      } catch {
        if (isMounted) setError(t("notebook.student.relationshipError"));
      } finally {
        if (isMounted) setIsLoading(false);
      }
    }
    void loadNotebooks();
    return () => { isMounted = false; };
  }, [t]);

  return (
    <RoleBasedLayout area="student" allowedRoles={["STUDENT"]} title={t("notebook.student.title")} description={t("notebook.student.description")} backLinkPlacement="title">
      {isLoading ? (
        <p className="text-sm text-muted">{t("notebook.student.loadingRelationship")}</p>
      ) : error ? (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">{error}</p>
      ) : choices.length > 0 ? (
        <div className="space-y-5">
          {choices.length > 1 && (
            <div className="max-w-md">
              <label htmlFor="student-notebook-choice" className="mb-1 block text-sm font-semibold text-dark">{t("notebook.student.selectNotebook")}</label>
              <select id="student-notebook-choice" value={selectedNotebookId} onChange={(event) => setSelectedNotebookId(event.target.value)} className="min-h-11 w-full rounded-xl border border-border bg-white px-3 text-sm text-dark">
                {choices.map((choice) => <option key={choice.id} value={choice.id}>{choice.label}{choice.isShared ? ` — ${t("notebook.student.sharedNotebook")}` : ` — ${t("notebook.student.personalNotebook")}`}</option>)}
              </select>
            </div>
          )}
          {selectedNotebookId && <NotebookWorkspace relationshipId={selectedNotebookId} mode="student" />}
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-border bg-surface p-8 text-center">
          <h2 className="font-semibold text-dark">{t("notebook.student.noTeacher")}</h2>
          <p className="mt-2 text-sm text-muted">{t("notebook.student.inviteHelp")}</p>
          <Link href="/student/teachers" className="mt-4 inline-flex min-h-10 items-center justify-center rounded-xl bg-primary px-4 text-sm font-semibold text-white" style={{ color: "var(--primary-foreground)" }}>
            {t("notebook.student.viewInvitations")}
          </Link>
        </div>
      )}
    </RoleBasedLayout>
  );
}
