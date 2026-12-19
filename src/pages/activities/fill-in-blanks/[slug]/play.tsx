import { Fragment, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { useRouter } from "next/router";
import axios from "axios";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { useAuth } from "@/modules/auth/contexts/AuthContext";
import { useTranslation } from "@/hooks/useTranslation";
import { useActivityParticipant } from "@/modules/activities/hooks/useActivityParticipant";
import { AnonymousParticipantField } from "@/modules/activities/components/AnonymousParticipantField";
import { PublicActivityLayout } from "@/modules/activities/components/PublicActivityLayout";
import { getPublicActivityExecutionService } from "@/modules/activities/services/getPublicActivityExecutionService";
import { fillInBlanksService } from "@/modules/activities/services/fillInBlanksService";
import type {
  FillInBlanksExecution,
  FillInBlanksResult,
} from "@/modules/activities/services/fillInBlanksService";

type Answers = Record<string, string>;
type Phase = "ready" | "playing" | "finished";

function getError(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as
      | { error?: { message?: string }; message?: string }
      | undefined;
    return (
      data?.error?.message ??
      data?.message ??
      "Não foi possível concluir a atividade."
    );
  }
  return error instanceof Error ? error.message : "Ocorreu um erro inesperado.";
}

function sanitizeExecution(data: FillInBlanksExecution): FillInBlanksExecution {
  const text = data.version.content.text;
  const rawBlanks = data.version.content.blanks;
  let maskedText = text;
  for (const blank of [...rawBlanks].sort(
    (first, second) => second.startOffset - first.startOffset,
  )) {
    if (
      blank.startOffset >= 0 &&
      blank.endOffset > blank.startOffset &&
      blank.endOffset <= maskedText.length
    ) {
      maskedText =
        maskedText.slice(0, blank.startOffset) +
        " ".repeat(blank.endOffset - blank.startOffset) +
        maskedText.slice(blank.endOffset);
    }
  }
  return {
    ...data,
    version: {
      ...data.version,
      content: {
        ...data.version.content,
        text: maskedText,
        blanks: rawBlanks.map((blank) => {
          const choices = [
            ...(blank.choices ??
              (blank.options?.length
                ? [...(blank.answers ?? []), ...blank.options]
                : [])),
          ];
          for (let index = choices.length - 1; index > 0; index -= 1) {
            const target = Math.floor(Math.random() * (index + 1));
            [choices[index], choices[target]] = [
              choices[target]!,
              choices[index]!,
            ];
          }
          return {
            id: blank.id,
            startOffset: blank.startOffset,
            endOffset: blank.endOffset,
            choices,
          };
        }),
      },
    },
  };
}

export default function PlayFillInBlanksPage() {
  const router = useRouter();
  const { t } = useTranslation();
  const { user } = useAuth();
  const participant = useActivityParticipant(user?.name);
  const slug = typeof router.query.slug === "string" ? router.query.slug : "";
  const [activity, setActivity] = useState<FillInBlanksExecution | null>(null);
  const [phase, setPhase] = useState<Phase>("ready");
  const [answers, setAnswers] = useState<Answers>({});
  const [sessionToken, setSessionToken] = useState("");
  const [result, setResult] = useState<FillInBlanksResult | null>(null);
  const [ranking, setRanking] = useState<FillInBlanksResult["ranking"]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!router.isReady || !slug) return;
    let cancelled = false;
    async function load(): Promise<void> {
      try {
        const loaded = user
          ? await fillInBlanksService.getExecution(slug)
          : await getPublicActivityExecutionService.execute<FillInBlanksExecution>(
              slug,
            );
        if (cancelled) return;
        if (
          loaded.type !== "fill_in_blanks" ||
          loaded.version.content.blanks.length === 0
        )
          throw new Error(t("activities.play.fillInBlanks.notReady"));
        const data = sanitizeExecution(loaded);
        setActivity(data);
        try {
          setRanking(await fillInBlanksService.getRanking(slug));
        } catch {
          setRanking([]);
        }
      } catch (caught: unknown) {
        if (!cancelled) setError(getError(caught));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [router.isReady, slug, user, t]);

  const blanks = activity?.version.content.blanks ?? [];
  const answeredCount = useMemo(
    () => blanks.filter((blank) => Boolean(answers[blank.id]?.trim())).length,
    [answers, blanks],
  );

  async function start(): Promise<void> {
    setError("");
    try {
      const session = await fillInBlanksService.startSession(
        slug,
        participant.payload(),
      );
      setSessionToken(session.sessionToken);
      setPhase("playing");
    } catch (caught: unknown) {
      setError(getError(caught));
    }
  }

  async function finish(): Promise<void> {
    if (!sessionToken) return;
    setSubmitting(true);
    setError("");
    try {
      const payload = Object.entries(answers)
        .filter(([, value]) => value.trim().length > 0)
        .map(([itemId, selectedId]) => ({
          itemId,
          selectedId: selectedId.trim(),
        }));
      const completed = await fillInBlanksService.finishSession(
        slug,
        sessionToken,
        payload,
        participant.participantId || undefined,
      );
      setResult(completed);
      setPhase("finished");
    } catch (caught: unknown) {
      setError(getError(caught));
    } finally {
      setSubmitting(false);
    }
  }

  function renderText(): ReactNode {
    if (!activity) return null;
    const text = activity.version.content.text;
    const parts: ReactNode[] = [];
    let cursor = 0;
    blanks.forEach((blank, index) => {
      if (blank.startOffset < cursor || blank.endOffset > text.length) return;
      parts.push(
        <Fragment key={`blank-${blank.id}`}>
          <span className="whitespace-pre-wrap">
            {text.slice(cursor, blank.startOffset)}
          </span>
          {blank.choices.length > 0 ? (
            <select
              aria-label={t("activities.play.fillInBlanks.blankLabel", {
                index: index + 1,
              })}
              disabled={phase !== "playing"}
              value={answers[blank.id] ?? ""}
              onChange={(event) =>
                setAnswers((current) => ({
                  ...current,
                  [blank.id]: event.target.value,
                }))
              }
              className="mx-1 inline-block min-h-10 max-w-full rounded-lg border border-primary/50 bg-background px-2 text-base text-dark focus-visible:outline-2 focus-visible:outline-focus-ring"
            >
              <option value="">
                {t("activities.play.fillInBlanks.select")}
              </option>
              {blank.choices.map((choice) => (
                <option key={choice} value={choice}>
                  {choice}
                </option>
              ))}
            </select>
          ) : (
            <input
              aria-label={t("activities.play.fillInBlanks.blankLabel", {
                index: index + 1,
              })}
              autoComplete="off"
              disabled={phase !== "playing"}
              value={answers[blank.id] ?? ""}
              onChange={(event) =>
                setAnswers((current) => ({
                  ...current,
                  [blank.id]: event.target.value,
                }))
              }
              className="mx-1 inline-block min-h-10 w-32 max-w-full rounded-lg border border-primary/50 bg-background px-2 text-center text-base text-dark focus-visible:outline-2 focus-visible:outline-focus-ring sm:w-40"
            />
          )}
        </Fragment>,
      );
      cursor = blank.endOffset;
    });
    parts.push(
      <span key="tail" className="whitespace-pre-wrap">
        {text.slice(cursor)}
      </span>,
    );
    return <p className="text-base leading-10 text-dark sm:text-lg">{parts}</p>;
  }

  return (
    <PublicActivityLayout
      immersive
      title={activity?.version.name ?? "Fill in the Blanks"}
      description={
        activity?.version.description ?? "Complete as lacunas do texto."
      }
      titleActions={
        <Link
          href={
            !user
              ? "/"
              : user.roles.includes("TEACHER")
                ? "/teacher"
                : user.roles.includes("ADMIN")
                  ? "/admin"
                  : "/student/activities"
          }
          className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-border bg-surface px-3 py-2 text-sm font-medium text-muted hover:text-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
        >
          <ArrowLeft size={16} aria-hidden="true" />
          {!user ? t("play.home") : t("play.back")}
        </Link>
      }
    >
      <main className="mx-auto w-full px-0 py-1 sm:px-0">
        {loading ? (
          <p className="py-12 text-center text-muted">{t("play.loading")}</p>
        ) : activity ? (
          <>
            {phase === "ready" && ranking.length > 0 && (
              <section className="mt-5 rounded-2xl border border-amber-200 bg-linear-to-br from-amber-50 to-orange-50 p-5 shadow-sm sm:p-7">
                <h2 className="flex items-center gap-2 font-semibold text-amber-950">
                  <span aria-hidden="true">🏆</span>Ranking
                </h2>
                <ol className="mt-3 divide-y divide-border rounded-xl border border-border">
                  {ranking.map((entry) => (
                    <li
                      key={`${entry.position}-${entry.createdAt}`}
                      className="flex justify-between gap-3 px-3 py-3 text-sm"
                    >
                      <span>
                        {entry.position}. {entry.studentName}
                      </span>
                      <strong>{entry.score} pts</strong>
                    </li>
                  ))}
                </ol>
              </section>
            )}
            {phase === "ready" && (
              <section className="mt-5 rounded-2xl border border-violet-200 bg-linear-to-br from-violet-50 to-fuchsia-50 p-5 shadow-sm sm:p-7">
                {!user && (
                  <div className="mb-4">
                    <AnonymousParticipantField
                      value={participant.studentName}
                      onChange={participant.setStudentName}
                    />
                  </div>
                )}
                <p className="text-sm text-muted">
                  {t("activities.play.fillInBlanks.blankCount", {
                    count: blanks.length,
                  })}
                </p>
                {activity.version.content.instructions && (
                  <p className="mt-3 text-sm leading-6 text-violet-950">
                    {activity.version.content.instructions}
                  </p>
                )}
                <button
                  type="button"
                  onClick={() => void start()}
                  disabled={!participant.isNameValid}
                  className="mt-4 min-h-11 w-full rounded-xl bg-violet-700 px-5 py-3 font-semibold text-white hover:bg-violet-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring disabled:opacity-50"
                >
                  Iniciar
                </button>
              </section>
            )}
            {phase === "playing" && (
              <section className="mt-5 rounded-2xl border border-cyan-200 bg-linear-to-br from-cyan-50 to-sky-50 p-5 shadow-sm sm:p-7">
                <div className="mb-4 flex items-center justify-between text-sm text-muted">
                  <span>
                    {t("activities.play.fillInBlanks.progress", {
                      answered: answeredCount,
                      total: blanks.length,
                    })}
                  </span>
                  <span>
                    {Math.round((answeredCount / blanks.length) * 100)}%
                  </span>
                </div>
                {renderText()}
                <button
                  type="button"
                  onClick={() => void finish()}
                  disabled={submitting}
                  className="mt-6 min-h-11 w-full rounded-xl bg-cyan-700 px-5 py-3 font-semibold text-white hover:bg-cyan-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring disabled:opacity-50"
                >
                  {submitting ? t("play.correcting") : t("play.finish")}
                </button>
              </section>
            )}
            {phase === "finished" && result && (
              <section className="mt-5 rounded-2xl border border-emerald-200 bg-linear-to-br from-emerald-50 to-teal-50 p-5 shadow-sm sm:p-7">
                <h2 className="text-xl font-bold text-dark">
                  {t("activities.play.fillInBlanks.completed")}
                </h2>
                <p className="mt-2 text-3xl font-bold text-primary">
                  {result.attempt.score} {t("play.points")}
                </p>
                <p className="mt-1 text-sm text-muted">
                  {t("activities.play.fillInBlanks.correctAnswers", {
                    correct: result.attempt.correctCount,
                    total: result.attempt.totalItems,
                  })}
                </p>
                <div className="mt-5 space-y-2">
                  {result.corrections.map((correction, index) => (
                    <div
                      key={correction.itemId}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border p-3 text-sm"
                    >
                      <span>
                        {t("activities.play.fillInBlanks.correction", {
                          index: index + 1,
                        })}
                        : {correction.selectedId ?? t("play.unanswered")}
                      </span>
                      <strong
                        className={
                          correction.isCorrect
                            ? "text-green-700"
                            : "text-red-700"
                        }
                      >
                        {correction.isCorrect
                          ? t("play.correct")
                          : `${t("play.correctAnswer")}: ${correction.expectedId}`}
                      </strong>
                    </div>
                  ))}
                </div>
                <h3 className="mt-6 font-semibold text-dark">
                  {t("play.ranking")}
                </h3>
                {result.ranking.length === 0 ? (
                  <p className="mt-2 text-sm text-muted">
                    {t("play.noRanking")}
                  </p>
                ) : (
                  <ol className="mt-2 divide-y divide-border rounded-xl border border-border">
                    {result.ranking.map((entry) => (
                      <li
                        key={`${entry.position}-${entry.createdAt}`}
                        className="flex justify-between gap-3 px-3 py-3 text-sm"
                      >
                        <span>
                          {entry.position}. {entry.studentName}
                        </span>
                        <strong>{entry.score} pts</strong>
                      </li>
                    ))}
                  </ol>
                )}
              </section>
            )}
          </>
        ) : (
          <p
            role="alert"
            className="rounded-xl bg-red-50 p-4 text-sm text-red-700"
          >
            {error || t("activities.play.fillInBlanks.notFound")}
          </p>
        )}
        {error && activity && (
          <p
            role="alert"
            className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700"
          >
            {error}
          </p>
        )}
      </main>
    </PublicActivityLayout>
  );
}
