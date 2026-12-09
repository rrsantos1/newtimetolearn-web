import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/router";
import axios from "axios";
import { ArrowLeft, CheckCircle2, ClipboardList } from "lucide-react";
import { RoleBasedLayout } from "@/components/layout/RoleBasedLayout";
import { SentenceOrderForm } from "@/modules/activities/components/SentenceOrderForm";
import type { CreateSentenceOrderFormValues } from "@/modules/activities/schemas/createDragDropSchemas";
import { createDragDropActivityService } from "@/modules/activities/services/createDragDropActivityService";
import api from "@/lib/api";
import { useTranslation } from "@/hooks/useTranslation";
import { activityCoverService } from "@/modules/activities/services/activityCoverService";

interface Response {
  success: true;
  data: {
    type: string;
    coverMediaAssetId: string | null;
    coverImageUrl: string | null;
    coverAltText: string | null;
    version: {
      name: string;
      description: string | null;
      difficulty: "EASY" | "MEDIUM" | "HARD";
      content: {
        sentences: Array<{
          id: string;
          words: Array<{ id: string; text: string }>;
        }>;
      };
    };
  };
}
function getError(error: unknown, fallback: string): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as
      | { error?: { message?: string } }
      | undefined;
    return data?.error?.message ?? fallback;
  }
  return fallback;
}
export default function EditSentenceOrderPage() {
  const router = useRouter();
  const { t } = useTranslation();
  const slug = typeof router.query.slug === "string" ? router.query.slug : "";
  const [initialValues, setInitialValues] =
    useState<CreateSentenceOrderFormValues | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [submitError, setSubmitError] = useState("");
  const [success, setSuccess] = useState(false);
  useEffect(() => {
    if (!router.isReady || !slug) return;
    let active = true;
    void (async () => {
      try {
        const response = await api.get<Response>(
          `/activities/${encodeURIComponent(slug)}`,
        );
        const activity = response.data.data;
        if (activity.type !== "sentence_order")
          throw new Error(t("activities.play.sentenceOrder.typeError"));
        if (active)
          setInitialValues({
            coverMediaAssetId: activity.coverMediaAssetId,
            coverImageUrl: activity.coverImageUrl,
            coverAltText: activity.coverAltText,
            name: activity.version.name,
            description: activity.version.description ?? "",
            difficulty: activity.version.difficulty,
            content: {
              sentences: activity.version.content.sentences.map((sentence) => ({
                id: sentence.id,
                words: sentence.words.map((word) => ({ ...word })),
              })),
            },
          });
      } catch (loadError: unknown) {
        if (active)
          setError(getError(loadError, t("sentenceOrder.form.loadError")));
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [router.isReady, slug, t]);
  async function handleSubmit(
    values: CreateSentenceOrderFormValues,
  ): Promise<void> {
    setSubmitError("");
    try {
      await createDragDropActivityService.updateSentenceOrder(slug, values);
      if (values.coverMediaAssetId !== undefined)
        await activityCoverService.update(
          slug,
          values.coverMediaAssetId ?? null,
        );
      setSuccess(true);
    } catch (saveError: unknown) {
      setSubmitError(
        getError(saveError, t("sentenceOrder.form.unexpectedError")),
      );
    }
  }
  return (
    <RoleBasedLayout
      area="teacher"
      allowedRoles={["TEACHER"]}
      title={t("activity.page.edit.sentenceOrder")}
      description={t("activity.page.editDescription.sentenceOrder")}
    >
      <div className="mb-6">
        <Link
          href="/teacher/activities"
          className="inline-flex min-h-10 items-center gap-2 text-sm font-medium text-muted"
        >
          <ArrowLeft size={16} /> {t("sentenceOrder.form.backActivities")}
        </Link>
      </div>
      {loading ? (
        <p
          role="status"
          className="rounded-xl bg-surface p-6 text-sm text-muted"
        >
          {t("sentenceOrder.form.loading")}
        </p>
      ) : error ? (
        <p
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          {error}
        </p>
      ) : success ? (
        <section className="mx-auto max-w-2xl rounded-2xl border border-border bg-surface p-8 text-center">
          <CheckCircle2 className="mx-auto mb-4 size-14 text-green-600" />
          <h2 className="text-2xl font-semibold text-dark">
            {t("sentenceOrder.form.saved")}
          </h2>
          <p className="mt-3 text-sm text-muted">
            {t("sentenceOrder.form.versionSaved")}
          </p>
          <Link
            href="/teacher/activities"
            className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-xl bg-dark px-5 text-sm font-semibold text-white" style={{ color: "var(--primary-foreground)" }}
          >
            <ClipboardList size={18} /> {t("sentenceOrder.form.myActivities")}
          </Link>
        </section>
      ) : initialValues ? (
        <SentenceOrderForm
          initialValues={initialValues}
          onSubmit={handleSubmit}
          submitError={submitError}
        />
      ) : null}
    </RoleBasedLayout>
  );
}
