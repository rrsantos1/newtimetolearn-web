import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/router";
import Link from "next/link";
import { UserMinus, Users } from "lucide-react";
import { RoleBasedLayout } from "@/components/layout/RoleBasedLayout";
import { useTranslation } from "@/hooks/useTranslation";
import {
  addStudentToClassroom,
  getClassroom,
  listClassrooms,
  removeStudentFromClassroom,
} from "@/modules/classrooms/services/classroomService";
import type { Classroom } from "@/modules/classrooms/types/classroom.types";
import { listTeacherRelationships } from "@/modules/teacher-students/services/teacherStudentService";
import type { TeacherStudentRelationship } from "@/modules/teacher-students/types/teacherStudent.types";

export default function TeacherClassroomDetailPage() {
  const router = useRouter();
  const { t } = useTranslation();
  const classroomId =
    typeof router.query.classroomId === "string"
      ? router.query.classroomId
      : "";
  const [classroom, setClassroom] = useState<Classroom | null>(null);
  const [relationships, setRelationships] = useState<
    TeacherStudentRelationship[]
  >([]);
  const [classrooms, setClassrooms] = useState<Classroom[]>([]);
  const [selectedRelationshipId, setSelectedRelationshipId] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    if (!classroomId) return;

    try {
      const [classroomData, relationshipData, classroomList] =
        await Promise.all([
          getClassroom(classroomId),
          listTeacherRelationships("ACTIVE"),
          listClassrooms(),
        ]);

      return {
        classroom: classroomData,
        relationships: relationshipData,
        classrooms: classroomList,
        error: "",
      };
    } catch {
      return {
        classroom: null,
        relationships: [],
        classrooms: [],
        error: t("classrooms.loadError"),
      };
    }
  }, [classroomId, t]);

  useEffect(() => {
    let cancelled = false;

    async function initialize() {
      const result = await load();

      if (cancelled || !result) return;

      setClassroom(result.classroom);
      setRelationships(result.relationships);
      setClassrooms(result.classrooms);
      setError(result.error);
      setLoading(false);
    }

    void initialize();

    return () => {
      cancelled = true;
    };
  }, [load]);

  const refreshClassroom = useCallback(async () => {
    setLoading(true);

    try {
      const result = await load();

      if (!result) return;

      setClassroom(result.classroom);
      setRelationships(result.relationships);
      setClassrooms(result.classrooms);
      setError(result.error);
    } finally {
      setLoading(false);
    }
  }, [load]);

  const available = useMemo(() => {
    const members = new Set(
      classrooms.flatMap((item) =>
        item.students.map((student) => student.relationshipId),
      ),
    );
    return relationships.filter(
      (relationship) => !members.has(relationship.id),
    );
  }, [classrooms, relationships]);
  async function handleAdd(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedRelationshipId) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await addStudentToClassroom(classroomId, selectedRelationshipId);
      setNotice(t("classrooms.addSuccess"));
      setSelectedRelationshipId("");
      await refreshClassroom();
    } catch {
      setError(t("classrooms.operationError"));
    } finally {
      setBusy(false);
    }
  }
  async function handleRemove(relationshipId: string) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await removeStudentFromClassroom(classroomId, relationshipId);
      setNotice(t("classrooms.removeSuccess"));
      await refreshClassroom();
    } catch {
      setError(t("classrooms.operationError"));
    } finally {
      setBusy(false);
    }
  }
  return (
    <RoleBasedLayout
      area="teacher"
      allowedRoles={["TEACHER"]}
      title={classroom?.name ?? t("classrooms.title")}
      description={classroom?.description ?? t("classrooms.description")}
    >
      {loading ? (
        <p className="text-sm text-muted">{t("classrooms.loading")}</p>
      ) : !classroom ? (
        <p
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
        >
          {error || t("classrooms.notFound")}
        </p>
      ) : (
        <div className="space-y-6">
          {error && (
            <p
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800"
            >
              {error}
            </p>
          )}
          {notice && (
            <p
              role="status"
              className="rounded-xl border border-green-200 bg-green-50 p-3 text-sm text-green-800"
            >
              {notice}
            </p>
          )}
          <Link
            href={`/teacher/classrooms/${classroom.id}/notebook`}
            className="inline-flex min-h-11 items-center justify-center rounded-xl bg-primary px-5 text-sm font-semibold text-white"
            style={{ color: "var(--primary-foreground)" }}
          >
            {t("notebook.teacher.title")}
          </Link>
          <section className="rounded-2xl border border-border bg-surface p-5 sm:p-6">
            <h2 className="font-semibold text-dark">
              {t("classrooms.addStudent")}
            </h2>
            {available.length === 0 ? (
              <p className="mt-3 text-sm text-muted">
                {t("classrooms.noAvailableStudents")}
              </p>
            ) : (
              <form
                onSubmit={(event) => void handleAdd(event)}
                className="mt-4 flex flex-col gap-3 sm:flex-row"
              >
                <label htmlFor="classroom-student" className="sr-only">
                  {t("classrooms.selectStudent")}
                </label>
                <select
                  id="classroom-student"
                  value={selectedRelationshipId}
                  onChange={(event) =>
                    setSelectedRelationshipId(event.target.value)
                  }
                  className="min-h-11 min-w-0 flex-1 rounded-xl border border-border bg-white px-3 text-sm text-dark"
                >
                  <option value="">{t("classrooms.selectStudent")}</option>
                  {available.map((relationship) => (
                    <option key={relationship.id} value={relationship.id}>
                      {relationship.student.name}
                    </option>
                  ))}
                </select>
                <button
                  type="submit"
                  disabled={busy || !selectedRelationshipId}
                  className="min-h-11 rounded-xl bg-primary px-5 text-sm font-semibold text-white disabled:opacity-60"
                  style={{ color: "var(--primary-foreground)" }}
                >
                  {t("classrooms.addStudent")}
                </button>
              </form>
            )}
          </section>
          <section className="rounded-2xl border border-border bg-surface p-5 sm:p-6">
            <div className="flex items-center gap-2">
              <Users size={19} aria-hidden="true" className="text-primary" />
              <h2 className="font-semibold text-dark">
                {t("classrooms.students")} ({classroom.students.length})
              </h2>
            </div>
            {classroom.students.length === 0 ? (
              <p className="mt-4 text-sm text-muted">{t("classrooms.empty")}</p>
            ) : (
              <ul className="mt-4 divide-y divide-border">
                {classroom.students.map((student) => (
                  <li
                    key={student.relationshipId}
                    className="flex flex-wrap items-center justify-between gap-3 py-3"
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-dark">{student.name}</p>
                      <p className="text-sm text-muted">
                        {student.email || student.username}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleRemove(student.relationshipId)}
                      aria-label={t("classrooms.removeStudent")}
                      className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-border px-3 text-sm font-semibold text-dark disabled:opacity-60"
                    >
                      <UserMinus size={16} aria-hidden="true" />{" "}
                      {t("classrooms.removeStudent")}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </RoleBasedLayout>
  );
}