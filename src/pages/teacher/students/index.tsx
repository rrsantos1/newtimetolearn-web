import { useCallback, useEffect, useState } from "react";
import axios from "axios";
import Link from "next/link";
import { BookOpen, KeyRound, Mail, RefreshCw, Search, UserMinus, Users, X } from "lucide-react";
import { RoleBasedLayout } from "@/components/layout/RoleBasedLayout";
import { FaqSection } from "@/modules/faq/components/FaqSection";
import { teacherStudentsFaq, teacherStudentsFaqEn } from "@/modules/faq/data/faqContent";
import { useTranslation } from "@/hooks/useTranslation";
import { StudentAccountForm } from "@/modules/teacher-students/components/StudentAccountForm";
import {
  changeStudentPassword,
  changeStudentPassword,
  cancelInvitation,
  endTeacherStudentRelationship,
  inviteStudent,
  listTeacherRelationships,
} from "@/modules/teacher-students/services/teacherStudentService";
import type {
  TeacherStudentRelationship,
  TeacherStudentStatus,
} from "@/modules/teacher-students/types/teacherStudent.types";

function getErrorMessage(error: unknown, fallback: string): string {
  if (axios.isAxiosError<{ error?: { message?: string } }>(error)) {
    return error.response?.data.error?.message ?? fallback;
  }
  return fallback;
}

export default function TeacherStudentsPage() {
  const { t, locale } = useTranslation();
  const statusLabels: Record<TeacherStudentStatus, string> = {
    PENDING: t("teacherStudents.statusPending"),
    ACTIVE: t("teacherStudents.statusActive"),
    REJECTED: t("teacherStudents.statusRejected"),
    CANCELLED: t("teacherStudents.statusCancelled"),
  };
  const [relationships, setRelationships] = useState<TeacherStudentRelationship[]>([]);
  const [email, setEmail] = useState("");
  const [studentSearch, setStudentSearch] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [notice, setNotice] = useState("");
  const [success, setSuccess] = useState("");
  const [passwordTarget, setPasswordTarget] = useState<TeacherStudentRelationship | null>(null);
  const [newStudentPassword, setNewStudentPassword] = useState("");
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [passwordTarget, setPasswordTarget] = useState<TeacherStudentRelationship | null>(null);
  const [newStudentPassword, setNewStudentPassword] = useState("");
  const [isChangingPassword, setIsChangingPassword] = useState(false);

  const loadRelationships = useCallback(async () => {
    setIsLoading(true);
    setNotice("");
    try {
      const data = await listTeacherRelationships();
      setRelationships(data);
    } catch (error: unknown) {
      setNotice(getErrorMessage(error, t("teacherStudents.operationError")));
    } finally {
      setIsLoading(false);
    }
  }, [t]);

  useEffect(() => {
    let isMounted = true;

    async function fetchRelationships(): Promise<void> {
      try {
        const data = await listTeacherRelationships();
        if (isMounted) setRelationships(data);
      } catch (error: unknown) {
        if (isMounted) setNotice(getErrorMessage(error, t("teacherStudents.operationError")));
      } finally {
        if (isMounted) setIsLoading(false);
      }
    }

    void fetchRelationships();

    return () => {
      isMounted = false;
    };
  }, [t]);

  async function handleInvite(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice("");
    setSuccess("");
    setIsSubmitting(true);
    try {
      const invitation = await inviteStudent(email.trim().toLowerCase());
      setSuccess(t("teacherStudents.invitationSent", { name: invitation.student.name }));
      setEmail("");
      await loadRelationships();
    } catch (error: unknown) {
      setNotice(getErrorMessage(error, t("teacherStudents.operationError")));
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleCancel(relationship: TeacherStudentRelationship) {
    setNotice("");
    setSuccess("");
    try {
      await cancelInvitation(relationship.id, "teacher");
      setSuccess(t("teacherStudents.invitationCancelled"));
      await loadRelationships();
    } catch (error: unknown) {
      setNotice(getErrorMessage(error, t("teacherStudents.operationError")));
    }
  }

  async function handleChangeStudentPassword(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!passwordTarget) return;

    setNotice("");
    setSuccess("");
    setIsChangingPassword(true);
    try {
      await changeStudentPassword(passwordTarget.id, newStudentPassword);
      setSuccess(t("teacherStudents.passwordChanged", { name: passwordTarget.student.name }));
      setPasswordTarget(null);
      setNewStudentPassword("");
    } catch (error: unknown) {
      setNotice(getErrorMessage(error, t("teacherStudents.passwordChangeError")));
    } finally {
      setIsChangingPassword(false);
    }
  }

  async function handleChangeStudentPassword(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!passwordTarget) return;

    setNotice("");
    setSuccess("");
    setIsChangingPassword(true);
    try {
      await changeStudentPassword(passwordTarget.id, newStudentPassword);
      setSuccess(t("teacherStudents.passwordChanged", { name: passwordTarget.student.name }));
      setPasswordTarget(null);
      setNewStudentPassword("");
    } catch (error: unknown) {
      setNotice(getErrorMessage(error, t("teacherStudents.passwordChangeError")));
    } finally {
      setIsChangingPassword(false);
    }
  }

  async function handleEnd(relationship: TeacherStudentRelationship) {
    const confirmed = window.confirm(t("teacherStudents.endConfirm", { name: relationship.student.name }));
    if (!confirmed) return;

    setNotice("");
    setSuccess("");
    try {
      await endTeacherStudentRelationship(relationship.id);
      setSuccess(t("teacherStudents.relationshipEnded"));
      await loadRelationships();
    } catch (error: unknown) {
      setNotice(getErrorMessage(error, t("teacherStudents.operationError")));
    }
  }

  const active = relationships.filter((item) => item.status === "ACTIVE");
  const normalizedSearch = studentSearch.trim().toLocaleLowerCase(locale);
  const filteredActive = active.filter((item) =>
    `${item.student.name} ${item.student.email} ${item.student.username ?? ""}`.toLocaleLowerCase(locale).includes(normalizedSearch)
  );
  const pending = relationships.filter((item) => item.status === "PENDING");
  const history = relationships.filter((item) => item.status === "REJECTED" || item.status === "CANCELLED");

  return (
    <RoleBasedLayout
      area="teacher"
      allowedRoles={["TEACHER"]}
      title={t("teacherStudents.title")}
      description={t("teacherStudents.description")}
      backLinkPlacement="title"
    >
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_24rem]">
        <section className="space-y-6">
          <div className="rounded-2xl border border-border bg-surface p-5 sm:p-6">
            <div className="flex items-center gap-3">
              <span className="flex size-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <Users size={21} aria-hidden="true" />
              </span>
              <div>
                <h2 className="font-semibold text-dark">{t("teacherStudents.linkedStudents")}</h2>
                <p className="text-sm text-muted">{t("teacherStudents.linkedDescription")}</p>
              </div>
            </div>

            {notice && <p className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800" role="alert">{notice}</p>}
            {success && <p className="mt-4 rounded-xl border border-green-200 bg-green-50 p-3 text-sm text-green-800" role="status">{success}</p>}

            {isLoading ? (
              <p className="mt-6 text-sm text-muted">{t("teacherStudents.loading")}</p>
            ) : active.length === 0 ? (
              <div className="mt-6 rounded-xl border border-dashed border-border p-6 text-center">
                <Users className="mx-auto text-muted" size={28} aria-hidden="true" />
                <p className="mt-3 text-sm font-medium text-dark">{t("teacherStudents.noLinkedStudents")}</p>
                <p className="mt-1 text-sm text-muted">{t("teacherStudents.inviteToStart")}</p>
              </div>
            ) : (
              <>
                <div className="relative mt-5">
                  <Search size={17} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
                  <label htmlFor="search-linked-students" className="sr-only">{t("teacherStudents.searchLabel")}</label>
                  <input
                    id="search-linked-students"
                    type="search"
                    value={studentSearch}
                    onChange={(event) => setStudentSearch(event.target.value)}
                    placeholder={t("teacherStudents.searchPlaceholder")}
                    className="min-h-11 w-full rounded-xl border border-border bg-white py-2 pl-10 pr-3 text-sm text-dark outline-none transition placeholder:text-muted focus:border-amber-500 focus:ring-4 focus:ring-amber-100"
                  />
                </div>
                {filteredActive.length === 0 ? (
                  <p className="mt-5 rounded-xl border border-dashed border-border p-5 text-center text-sm text-muted">
                    {t("teacherStudents.noSearchResults")}
                  </p>
                ) : (
                  <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {filteredActive.map((relationship) => (
                      <article key={relationship.id} className="flex min-w-0 items-center justify-between gap-3 rounded-xl border border-border p-4">
                        <div className="min-w-0 flex-1">
                          <h3 className="wrap-break-word font-semibold text-dark">{relationship.student.name}</h3>
                          <p className="mt-1 break-all text-sm text-muted">{relationship.student.email || relationship.student.username || t("teacherStudents.noEmail")}</p>
                          <span className="mt-3 inline-flex rounded-full bg-green-50 px-2.5 py-1 text-xs font-medium text-green-700">{statusLabels[relationship.status]}</span>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <Link
                            href={`/teacher/students/${relationship.id}/notebook`}
                            aria-label={t("teacherStudents.openNotebookAria", { name: relationship.student.name })}
                            title={t("teacherStudents.openNotebook")}
                            className="inline-flex size-11 items-center justify-center rounded-lg bg-primary text-white transition hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                            style={{ color: "var(--primary-foreground)" }}
                          >
                            <BookOpen size={19} aria-hidden="true" />
                          </Link>
                          <button
                            type="button"
                            onClick={() => {
                              setPasswordTarget(relationship);
                              setNewStudentPassword("");
                              setNotice("");
                              setSuccess("");
                            }}
                            aria-label={t("teacherStudents.changePasswordAria", { name: relationship.student.name })}
                            title={t("teacherStudents.changePassword")}
                            className="inline-flex size-11 items-center justify-center rounded-lg border border-border text-dark transition hover:bg-background focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-600"
                          >
                            <KeyRound size={19} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setPasswordTarget(relationship);
                              setNewStudentPassword("");
                              setNotice("");
                              setSuccess("");
                            }}
                            aria-label={t("teacherStudents.changePasswordAria", { name: relationship.student.name })}
                            title={t("teacherStudents.changePassword")}
                            className="inline-flex size-11 items-center justify-center rounded-lg border border-border text-dark transition hover:bg-background focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-600"
                          >
                            <KeyRound size={19} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleEnd(relationship)}
                            aria-label={t("teacherStudents.endRelationshipAria", { name: relationship.student.name })}
                            title={t("teacherStudents.endRelationship")}
                            className="inline-flex size-11 items-center justify-center rounded-lg border border-border text-dark transition hover:bg-background focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-600"
                          >
                            <UserMinus size={19} aria-hidden="true" />
                          </button>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>

          <div className="rounded-2xl border border-border bg-surface p-5 sm:p-6">
            <h2 className="font-semibold text-dark">{t("teacherStudents.sentInvitations")}</h2>
            {pending.length === 0 ? (
              <p className="mt-3 text-sm text-muted">{t("teacherStudents.noPendingInvitations")}</p>
            ) : (
              <div className="mt-3 divide-y divide-border">
                {pending.map((relationship) => (
                  <article key={relationship.id} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <h3 className="font-medium text-dark">{relationship.student.name}</h3>
                      <p className="text-sm text-muted">{relationship.student.email || relationship.student.username || t("teacherStudents.noEmail")}</p>
                      <span className="mt-1 inline-block text-xs text-amber-700">{statusLabels[relationship.status]}</span>
                    </div>
                    <button type="button" onClick={() => void handleCancel(relationship)} className="min-h-10 rounded-lg border border-border px-3 text-sm font-semibold text-dark hover:bg-background">
                      {t("teacherStudents.cancelInvitation")}
                    </button>
                  </article>
                ))}
              </div>
            )}
          </div>

          {history.length > 0 && (
            <div className="rounded-2xl border border-border bg-surface p-5 sm:p-6">
              <h2 className="font-semibold text-dark">{t("teacherStudents.history")}</h2>
              <div className="mt-3 divide-y divide-border">
                {history.map((relationship) => (
                  <div key={relationship.id} className="flex items-center justify-between gap-3 py-3">
                    <div>
                      <p className="text-sm font-medium text-dark">{relationship.student.name}</p>
                      <p className="text-xs text-muted">{relationship.student.email || relationship.student.username || t("teacherStudents.noEmail")}</p>
                    </div>
                    <span className="text-xs text-muted">{statusLabels[relationship.status]}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        <aside className="h-fit space-y-6 rounded-2xl border border-border bg-surface p-5 sm:p-6">
          <Link href="/teacher/classrooms" className="inline-flex min-h-10 w-full items-center justify-center rounded-xl border border-border px-4 text-sm font-semibold text-dark transition hover:bg-background">{t("classrooms.manage")}</Link>
          <StudentAccountForm onCreated={async (message) => {
            setSuccess(message);
            setNotice("");
            await loadRelationships();
          }} />
          <div className="border-t border-border pt-6">
          <span className="flex size-11 items-center justify-center rounded-xl bg-amber-100 text-amber-800">
            <Mail size={21} aria-hidden="true" />
          </span>
          <h2 className="mt-4 font-semibold text-dark">{t("teacherStudents.inviteStudent")}</h2>
          <p className="mt-2 text-sm leading-6 text-muted">
            {t("teacherStudents.inviteDescription")}
          </p>
          <form className="mt-5 space-y-3" onSubmit={(event) => void handleInvite(event)}>
            <label htmlFor="student-email" className="block text-sm font-medium text-dark">{t("teacherStudents.studentEmail")}</label>
            <input
              id="student-email"
              type="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="aluno@exemplo.com"
              className="min-h-11 w-full rounded-xl border border-border bg-white px-3 text-sm outline-none focus:border-amber-500 focus:ring-4 focus:ring-amber-100"
            />
            <button type="submit" disabled={isSubmitting || !email.trim()} className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 font-semibold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60" style={{ color: "var(--primary-foreground)" }}>
              {isSubmitting ? t("teacherStudents.sending") : <><Search size={16} aria-hidden="true" /> {t("teacherStudents.sendInvitation")}</>}
            </button>
          </form>
          <button type="button" onClick={() => void loadRelationships()} disabled={isLoading} className="mt-4 inline-flex min-h-10 w-full items-center justify-center gap-2 text-sm font-medium text-muted hover:text-dark">
            <RefreshCw size={15} aria-hidden="true" /> {t("teacherStudents.refreshList")}
          </button>
          <p className="mt-4 text-xs leading-5 text-muted">
            {t("teacherStudents.confirmationNotice")}
          </p>
          </div>
        </aside>
      </div>
      {passwordTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="presentation">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="change-student-password-title"
            className="w-full max-w-md rounded-2xl bg-surface p-5 shadow-xl sm:p-6"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 id="change-student-password-title" className="text-lg font-semibold text-dark">
                  {t("teacherStudents.changePassword")}
                </h2>
                <p className="mt-1 text-sm text-muted">{passwordTarget.student.name}</p>
              </div>
              <button
                type="button"
                onClick={() => setPasswordTarget(null)}
                aria-label={t("common.close")}
                className="inline-flex size-10 shrink-0 items-center justify-center rounded-lg text-muted hover:bg-background"
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>
            <form className="mt-5 space-y-4" onSubmit={(event) => void handleChangeStudentPassword(event)}>
              <div>
                <label htmlFor="student-new-password" className="block text-sm font-medium text-dark">
                  {t("teacherStudents.newPassword")}
                </label>
                <input
                  id="student-new-password"
                  type="password"
                  autoComplete="new-password"
                  minLength={8}
                  maxLength={72}
                  required
                  value={newStudentPassword}
                  onChange={(event) => setNewStudentPassword(event.target.value)}
                  className="mt-1 min-h-11 w-full rounded-xl border border-border bg-white px-3 text-sm text-dark outline-none focus:border-amber-500 focus:ring-4 focus:ring-amber-100"
                />
                <p className="mt-1 text-xs text-muted">{t("teacherStudents.studentPasswordHint")}</p>
              </div>
              <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  disabled={isChangingPassword}
                  onClick={() => setPasswordTarget(null)}
                  className="min-h-11 rounded-xl border border-border px-4 text-sm font-semibold text-dark hover:bg-background disabled:opacity-60"
                >
                  {t("common.close")}
                </button>
                <button
                  type="submit"
                  disabled={isChangingPassword || newStudentPassword.length < 8}
                  className="min-h-11 rounded-xl bg-primary px-4 text-sm font-semibold text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
                  style={{ color: "var(--primary-foreground)" }}
                >
                  {isChangingPassword ? t("teacherStudents.changingPassword") : t("teacherStudents.savePassword")}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
      {passwordTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="change-student-password-title"
            className="w-full max-w-md rounded-2xl bg-surface p-5 shadow-xl sm:p-6"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 id="change-student-password-title" className="text-lg font-semibold text-dark">
                  {t("teacherStudents.changePassword")}
                </h2>
                <p className="mt-1 text-sm text-muted">{passwordTarget.student.name}</p>
              </div>
              <button
                type="button"
                onClick={() => setPasswordTarget(null)}
                aria-label={t("common.close")}
                className="inline-flex size-10 shrink-0 items-center justify-center rounded-lg text-muted hover:bg-background"
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>
            <form className="mt-5 space-y-4" onSubmit={(event) => void handleChangeStudentPassword(event)}>
              <div>
                <label htmlFor="student-new-password" className="block text-sm font-medium text-dark">
                  {t("teacherStudents.newPassword")}
                </label>
                <input
                  id="student-new-password"
                  type="password"
                  autoComplete="new-password"
                  minLength={8}
                  maxLength={72}
                  required
                  value={newStudentPassword}
                  onChange={(event) => setNewStudentPassword(event.target.value)}
                  className="mt-1 min-h-11 w-full rounded-xl border border-border bg-white px-3 text-sm text-dark outline-none focus:border-amber-500 focus:ring-4 focus:ring-amber-100"
                />
                <p className="mt-1 text-xs text-muted">{t("teacherStudents.studentPasswordHint")}</p>
              </div>
              <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  disabled={isChangingPassword}
                  onClick={() => setPasswordTarget(null)}
                  className="min-h-11 rounded-xl border border-border px-4 text-sm font-semibold text-dark hover:bg-background disabled:opacity-60"
                >
                  {t("common.close")}
                </button>
                <button
                  type="submit"
                  disabled={isChangingPassword || newStudentPassword.length < 8}
                  className="min-h-11 rounded-xl bg-primary px-4 text-sm font-semibold text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
                  style={{ color: "var(--primary-foreground)" }}
                >
                  {isChangingPassword ? t("teacherStudents.changingPassword") : t("teacherStudents.savePassword")}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
      <FaqSection title={t("teacherStudents.faqTitle")} description={t("teacherStudents.faqDescription")} items={locale === "pt-BR" ? teacherStudentsFaq : teacherStudentsFaqEn} />
    </RoleBasedLayout>
  );
}
