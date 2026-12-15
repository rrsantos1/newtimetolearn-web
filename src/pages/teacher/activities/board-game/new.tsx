import { useState } from "react";
import Link from "next/link";
import axios from "axios";
import { ArrowLeft, CheckCircle2, ClipboardList } from "lucide-react";
import { RoleBasedLayout } from "@/components/layout/RoleBasedLayout";
import { useTranslation } from "@/hooks/useTranslation";
import { BoardGameForm } from "@/modules/activities/components/BoardGameForm";
import { createBoardGameService } from "@/modules/activities/services/createBoardGameService";
import type { CreateBoardGameFormValues } from "@/modules/activities/schemas/createBoardGameSchema";
import type { TranslationKey } from "@/lib/i18n/translations";

function getErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as { error?: { message?: string }; message?: string } | undefined;
    return data?.error?.message ?? data?.message ?? "boardGame.form.saveError";
  }
  return "boardGame.form.unexpectedError";
}

export default function NewBoardGamePage() {
  const { t } = useTranslation();
  const [success, setSuccess] = useState(false);
  const [submitError, setSubmitError] = useState("");

  async function handleSubmit(values: CreateBoardGameFormValues): Promise<void> {
    setSubmitError("");
    try {
      await createBoardGameService.execute(values);
      setSuccess(true);
    } catch (error: unknown) {
      setSubmitError(t(getErrorMessage(error) as TranslationKey));
      throw error;
    }
  }

  return (
    <RoleBasedLayout area="teacher" allowedRoles={["TEACHER"]} title={t("activity.page.create.boardGame")} description={t("activity.page.description.boardGame")}>
      {success ? (
        <section className="mx-auto max-w-2xl rounded-2xl border border-border bg-surface p-6 text-center shadow-sm sm:p-8">
          <CheckCircle2 aria-hidden="true" className="mx-auto mb-4 size-14 text-green-600" />
<<<<<<< HEAD
          <h2 className="text-2xl font-semibold text-dark">Jogo salvo!</h2>
          <p className="mt-3 text-sm leading-6 text-muted">O jogo foi salvo como rascunho e poderá ser enviado para revisão.</p>
          <Link href="/teacher/activities" className="mt-6 inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-dark px-5 py-3 text-sm font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring" style={{ color: "var(--primary-foreground)" }}>
=======
          <h2 className="text-2xl font-semibold text-dark">{t("boardGame.form.createdTitle")}</h2>
          <p className="mt-3 text-sm leading-6 text-muted">{t("boardGame.form.createdDescription")}</p>
          <Link href="/teacher/activities" className="mt-6 inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-dark px-5 py-3 text-sm font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring">
>>>>>>> 1234413617c3e02ffd12f806a9bf0f507427eccc
            <ClipboardList aria-hidden="true" size={18} /> {t("activity.page.viewActivities")}
          </Link>
        </section>
      ) : (
        <>
          <div className="mb-6">
            <Link href="/teacher/activities/new" className="inline-flex min-h-10 items-center gap-2 text-sm font-medium text-muted hover:text-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring">
              <ArrowLeft aria-hidden="true" size={16} /> {t("activity.page.backToFormats")}
            </Link>
          </div>
          <BoardGameForm onSubmit={handleSubmit} submitError={submitError} />
        </>
      )}
    </RoleBasedLayout>
  );
}
