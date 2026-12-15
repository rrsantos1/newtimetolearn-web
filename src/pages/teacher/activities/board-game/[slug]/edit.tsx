import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/router";
import axios from "axios";
import { ArrowLeft, CheckCircle2, ClipboardList, LoaderCircle } from "lucide-react";
import { RoleBasedLayout } from "@/components/layout/RoleBasedLayout";
import { useTranslation } from "@/hooks/useTranslation";
import { BoardGameForm } from "@/modules/activities/components/BoardGameForm";
import type { CreateBoardGameFormValues } from "@/modules/activities/schemas/createBoardGameSchema";
import type { TranslationKey } from "@/lib/i18n/translations";
import { getBoardGameService, type EditableBoardGameActivity } from "@/modules/activities/services/getBoardGameService";
import { updateBoardGameService } from "@/modules/activities/services/updateBoardGameService";
import { submitActivityVersionService } from "@/modules/activities/services/wordSearch/submitActivityVersionService";

function getErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as { error?: { message?: string }; message?: string } | undefined;
    return data?.error?.message ?? data?.message ?? "boardGame.form.loadOrUpdateError";
  }
  return "boardGame.form.unexpectedError";
}

export default function EditBoardGamePage() {
  const router = useRouter();
  const { t } = useTranslation();
  const [activity, setActivity] = useState<EditableBoardGameActivity | null>(null);
  const [initialValues, setInitialValues] = useState<CreateBoardGameFormValues | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [submitError, setSubmitError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [resubmitMessage, setResubmitMessage] = useState("");
  const [resubmitError, setResubmitError] = useState(false);
  const [resubmitting, setResubmitting] = useState(false);

  useEffect(() => {
    if (!router.isReady) return;
    const slugParam = router.query.slug;
    const slug = Array.isArray(slugParam) ? slugParam[0] : slugParam;
    let cancelled = false;

    async function load(): Promise<void> {
      if (!slug) {
        setLoadError(t("boardGame.form.identifyError"));
        setLoading(false);
        return;
      }
      try {
        const result = await getBoardGameService.execute(slug);
        if (cancelled) return;
        if (result.type !== "board_game") {
          setLoadError(t("boardGame.form.invalidType"));
          return;
        }
        setActivity(result);
        setInitialValues({
          name: result.version.name,
          description: result.version.description ?? "",
          difficulty: result.version.difficulty,
          coverMediaAssetId: result.coverMediaAssetId,
          coverImageUrl: result.coverImageUrl,
          coverAltText: result.coverAltText,
          content: {
            questions: result.version.content.questions.map((question) => ({
              ...question,
              explanation: question.explanation ?? "",
            })),
            specialSpaces: result.version.content.specialSpaces,
          },
        });
      } catch (error: unknown) {
        if (!cancelled) setLoadError(t(getErrorMessage(error) as TranslationKey));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void load();
    return () => { cancelled = true; };
  }, [router.isReady, router.query.slug, t]);

  async function handleSubmit(values: CreateBoardGameFormValues): Promise<void> {
    if (!activity) return;
    setSubmitError("");
    setSuccessMessage("");
    try {
      const result = await updateBoardGameService.execute(activity.slug, values);
      setActivity((current) => current ? {
        ...current,
        version: {
          ...current.version,
          name: values.name,
          description: values.description?.trim() ?? null,
          difficulty: values.difficulty,
          status: result.version.status,
          revision: result.version.revision,
          content: values.content,
          reviewFeedback: null,
        },
      } : current);
      setInitialValues(values);
      setSuccessMessage(t("boardGame.form.updatedDraft"));
    } catch (error: unknown) {
      setSubmitError(t(getErrorMessage(error) as TranslationKey));
      throw error;
    }
  }

  async function handleResubmit(): Promise<void> {
    if (!activity || resubmitting) return;
    setResubmitting(true);
    setResubmitMessage("");
    setResubmitError(false);
    try {
      await submitActivityVersionService.execute(activity.slug);
      setActivity((current) => current ? {
        ...current,
        version: { ...current.version, status: "PENDING_REVIEW", reviewFeedback: null, submittedAt: new Date().toISOString() },
      } : current);
      setResubmitMessage(t("boardGame.form.resubmitSuccess"));
    } catch (error: unknown) {
      setResubmitError(true);
      setResubmitMessage(t(getErrorMessage(error) as TranslationKey));
    } finally {
      setResubmitting(false);
    }
  }

  const canSubmitForReview = activity !== null && ["DRAFT", "REJECTED", "CHANGES_REQUESTED"].includes(activity.version.status);

  return (
    <RoleBasedLayout area="teacher" allowedRoles={["TEACHER"]} title={t("activity.page.edit.boardGame")} description={t("activity.page.editDescription.boardGame")}>
      <div className="mb-6">
        <Link href="/teacher/activities" className="inline-flex min-h-10 items-center gap-2 text-sm font-medium text-muted hover:text-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring">
          <ArrowLeft aria-hidden="true" size={16} /> {t("boardGame.form.backToActivities")}
        </Link>
      </div>
      {loading ? (
        <section role="status" className="flex min-h-48 flex-col items-center justify-center gap-3 rounded-2xl border border-border bg-surface p-6">
          <LoaderCircle aria-hidden="true" className="size-8 animate-spin text-primary" />
          <p className="text-sm text-muted">{t("boardGame.form.loading")}</p>
        </section>
      ) : loadError ? (
        <section role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-6">
          <h2 className="font-semibold text-red-800">{t("boardGame.form.loadErrorTitle")}</h2>
          <p className="mt-2 text-sm text-red-700">{loadError}</p>
          <Link href="/teacher/activities" className="mt-5 inline-flex min-h-10 items-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-white">
            <ClipboardList aria-hidden="true" size={16} /> {t("boardGame.form.backActivities")}
          </Link>
        </section>
      ) : activity && initialValues ? (
        <>
          {successMessage && <div role="status" className="mb-5 flex items-start gap-3 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-800"><CheckCircle2 aria-hidden="true" size={18} className="mt-0.5 shrink-0" /><p>{successMessage}</p></div>}
          {activity.version.reviewFeedback && <section className="mb-5 rounded-xl border border-amber-200 bg-amber-50 p-4"><h2 className="font-semibold text-amber-900">{t("boardGame.form.reviewFeedback")}</h2><p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-amber-800">{activity.version.reviewFeedback}</p></section>}
          <BoardGameForm initialValues={initialValues} submitLabel={t("boardGame.form.saveChanges")} onSubmit={handleSubmit} submitError={submitError} />
          {canSubmitForReview && (
            <section className="mt-6 rounded-2xl border border-border bg-surface p-5 sm:p-6">
              <h2 className="font-semibold text-dark">{t("boardGame.form.readyToSubmit")}</h2>
              <p className="mt-1 text-sm leading-6 text-muted">{t("boardGame.form.submitHint")}</p>
              {resubmitMessage && <div role={resubmitError ? "alert" : "status"} className={`mt-4 flex items-start gap-3 rounded-xl border p-4 text-sm ${resubmitError ? "border-red-200 bg-red-50 text-red-800" : "border-green-200 bg-green-50 text-green-800"}`}><CheckCircle2 aria-hidden="true" size={18} className="mt-0.5 shrink-0" /><p>{resubmitMessage}</p></div>}
              <button type="button" onClick={() => void handleResubmit()} disabled={resubmitting} className="mt-4 inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring disabled:opacity-60">
                {resubmitting ? t("boardGame.form.submitting") : t("boardGame.form.submitApproval")}
              </button>
            </section>
          )}
        </>
      ) : null}
    </RoleBasedLayout>
  );
}
