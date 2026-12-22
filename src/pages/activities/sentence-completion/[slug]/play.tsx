import { getPublicActivityExecutionService } from "@/modules/activities/services/getPublicActivityExecutionService";
import { useRouter } from "next/router";
import api from "@/lib/api";
import Link from "next/link";
import { playActivitySound } from "@/modules/users/utils/activitySounds";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ConfettiCelebration } from "@/modules/activities/components/ConfettiCelebration";
import { ActivitySoundToggle } from "@/modules/activities/components/ActivitySoundToggle";
import axios from "axios";
import { ArrowLeft, LoaderCircle, Play, Trophy, Undo2 } from "lucide-react";
import { PublicActivityLayout } from "@/modules/activities/components/PublicActivityLayout";
import { useAuth } from "@/modules/auth/contexts/AuthContext";
import { useActivityParticipant } from "@/modules/activities/hooks/useActivityParticipant";
import { AnonymousParticipantField } from "@/modules/activities/components/AnonymousParticipantField";

import {
  dragDropActivityService,
  type DragDropAttemptResult,
  type DragDropRankingEntry,
  type DragDropAnswer,
} from "@/modules/activities/services/dragDropActivityService";
import { useTranslation } from "@/hooks/useTranslation";
import { confirmActivityRanking } from "@/modules/activities/utils/confirmActivityRanking";

interface WordItem {
  id: string;
  text: string;
}
interface BlankItem {
  id: string;
  expectedWordId?: string;
}
interface SentenceItem {
  id: string;
  text: string;
  blanks: BlankItem[];
}
interface ActivityResponse {
  success: true;
  data: {
    slug: string;
    type: string;
    isOwner: boolean;
    version: {
      versionNumber: number;
      name: string;
      description: string | null;

      content: { words: WordItem[]; sentences: SentenceItem[] };
    };
  };
}
type Phase = "ready" | "playing" | "finished";

function shuffle<T>(items: T[]): T[] {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const target = Math.floor(Math.random() * (index + 1));
    [result[index], result[target]] = [result[target]!, result[index]!];
  }
  return result;
}
function getErrorMessage(error: unknown, fallback: string): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as
      | { error?: { message?: string }; message?: string }
      | undefined;
    return data?.error?.message ?? data?.message ?? fallback;
  }
  return fallback;
}
function RankingList({
  ranking,
}: Readonly<{ ranking: DragDropRankingEntry[] }>) {
  const { t } = useTranslation();
  if (ranking.length === 0)
    return <p className="mt-3 text-sm text-muted">{t("play.noRanking")}</p>;
  return (
    <ol className="mt-3 divide-y divide-border overflow-hidden rounded-xl border border-border">
      {ranking.slice(0, 5).map((entry) => (
        <li
          key={`${entry.position}-${entry.createdAt}`}
          className="flex items-center justify-between gap-3 px-3 py-3"
        >
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-bold text-dark">
              {entry.position}
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-dark">
                {entry.studentName}
              </p>
            </div>
          </div>
          <span className="shrink-0 text-sm font-bold text-dark">
            {entry.score} pts
          </span>
        </li>
      ))}
    </ol>
  );
}

export default function SentenceCompletionPlayPage() {
  const { t } = useTranslation();
  const router = useRouter();
  const { user } = useAuth();
  const participant = useActivityParticipant(user?.name);
  const canParticipateInRanking = !user || user.roles.some((role) => ["STUDENT", "TEACHER", "ADMIN"].includes(role));
  const isTeacherOrAdmin = user?.roles.some((role) => role === "TEACHER" || role === "ADMIN") ?? false;
  const backHref = !user
    ? "/"
    : user.roles.includes("TEACHER")
      ? "/teacher"
      : user.roles.includes("ADMIN")
        ? "/admin"
        : "/student/activities";
  const backLabel = !user ? t("play.home") : t("play.back");
  const slug = typeof router.query.slug === "string" ? router.query.slug : "";
  const [activity, setActivity] = useState<ActivityResponse["data"] | null>(
    null,
  );
  const [words, setWords] = useState<WordItem[]>([]);
  const [phase, setPhase] = useState<Phase>("ready");
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [undoHistory, setUndoHistory] = useState<Array<Record<string, string>>>([]);
  const [selectedWordId, setSelectedWordId] = useState("");
  const [draggedWordId, setDraggedWordId] = useState("");
  const [sessionToken, setSessionToken] = useState("");
  const [starting, setStarting] = useState(false);
  const [result, setResult] = useState<DragDropAttemptResult | null>(null);
  const [ranking, setRanking] = useState<DragDropRankingEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [rankingLoading, setRankingLoading] = useState(false);
  const [rankingError, setRankingError] = useState("");
  const [error, setError] = useState("");
  const [submitError, setSubmitError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const assignedWords = useMemo(
    () => new Set(Object.values(answers)),
    [answers],
  );
  const blanks = useMemo(
    () =>
      activity?.version.content.sentences.flatMap(
        (sentence) => sentence.blanks,
      ) ?? [],
    [activity],
  );

  const loadRanking = useCallback(
    async (activitySlug: string) => {
      if (!canParticipateInRanking) return;
      setRankingLoading(true);
      setRankingError("");
      try {
        setRanking(
          await dragDropActivityService.getRanking(
            activitySlug,
            "sentence-completion",
          ),
        );
      } catch (loadError: unknown) {
        setRankingError(getErrorMessage(loadError, t("play.loadingRanking")));
      } finally {
        setRankingLoading(false);
      }
    },
    [canParticipateInRanking, t],
  );

  useEffect(() => {
    if (!router.isReady || !slug) return;
    let active = true;
    void (async () => {
      try {
        const loaded = user
          ? (await api.get<ActivityResponse>(`/activities/${encodeURIComponent(slug)}`)).data.data
          : await getPublicActivityExecutionService.execute<ActivityResponse["data"]>(slug);
        if (!active) return;
        if (loaded.type !== "sentence_completion")
          throw new Error(t("activities.play.sentenceCompletion.typeError"));
        setActivity(loaded);
        setWords(shuffle(loaded.version.content.words));
        if (canParticipateInRanking) void loadRanking(loaded.slug);
      } catch (loadError: unknown) {
        if (active)
          setError(
            getErrorMessage(
              loadError,
              t("activities.play.sentenceCompletion.loadError"),
            ),
          );
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [canParticipateInRanking, loadRanking, router.isReady, slug, user, t, participant]);

  const finishActivity = useCallback(
    async (finalAnswers: Record<string, string>) => {
      if (phase !== "playing" || !activity || submitting) return;
      const shouldIncludeInRanking = confirmActivityRanking(isTeacherOrAdmin);
    setPhase("finished");
      setSubmitError("");
      if (!canParticipateInRanking) return;
      setSubmitting(true);
      try {
        const answersToSubmit: DragDropAnswer[] = Object.entries(
          finalAnswers,
        ).map(([itemId, selectedId]) => ({ itemId, selectedId }));
        const submitted = await dragDropActivityService.submit(
          activity.slug,
          "sentence-completion",
          answersToSubmit,
          sessionToken,
          { ...participant.payload(), includeInRanking: shouldIncludeInRanking },
        );
        setResult(submitted);
        setRanking(submitted.ranking);
        if (
          submitted.attempt.totalItems > 0 &&
          submitted.attempt.correctCount === submitted.attempt.totalItems
        ) {
          playActivitySound("applause");
        } else if (submitted.attempt.correctCount > 0) {
          playActivitySound("success");
        } else {
          playActivitySound("error");
        }
      } catch (submitFailure: unknown) {
        setSubmitError(
          getErrorMessage(
            submitFailure,
            t("activities.play.sentenceCompletion.submitError"),
          ),
        );
      } finally {
        setSubmitting(false);
      }
    },
    [activity, canParticipateInRanking, isTeacherOrAdmin, phase, sessionToken, submitting, t, participant],
  );

  function assign(blankId: string, wordId: string): void {
    if (phase !== "playing") return;
    setUndoHistory((history) => [...history, answers]);
    setAnswers((previous) => {
      const next = { ...previous };
      for (const [assignedBlankId, assignedWordId] of Object.entries(next)) {
        if (assignedBlankId === blankId || assignedWordId === wordId)
          delete next[assignedBlankId];
      }
      next[blankId] = wordId;
      return next;
    });
    setSelectedWordId("");
  }

  function undoLastAction(): void {
    const previousAnswers = undoHistory[undoHistory.length - 1];
    if (!previousAnswers) return;
    setAnswers(previousAnswers);
    setUndoHistory((history) => history.slice(0, -1));
    setSelectedWordId("");
    setDraggedWordId("");
  }

  async function start(): Promise<void> {
    if (!activity || starting) return;
    setStarting(true);
    setSubmitError("");
    try {
      const session = canParticipateInRanking
        ? await dragDropActivityService.startWithIdentifiers(activity.slug, "sentence-completion", participant.payload())
        : null;
      if (canParticipateInRanking && session?.versionNumber !== activity.version.versionNumber) {
        throw new Error(t("activities.play.sentenceCompletion.submitError"));
      }
      setSessionToken(session?.sessionToken ?? "");
      setAnswers({});
      setUndoHistory([]);
      setSelectedWordId("");
      setResult(null);
      setPhase("playing");
    } catch (startFailure: unknown) {
      setSubmitError(getErrorMessage(startFailure, t("activities.play.sentenceCompletion.submitError")));
    } finally {
      setStarting(false);
    }
  }

  function renderSentence(sentence: SentenceItem) {
    const normalizedText = sentence.text.replace(/\s*\n\s*/g, " ");
    const segments = normalizedText.split(/(\{\{[^{}]+\}\})/g);
    return segments.map((segment, index) => {
      const match = /^\{\{([^{}]+)\}\}$/.exec(segment);
      if (!match)
        return <span key={`${sentence.id}-text-${index}`}>{segment}</span>;
      const blankId = match[1];
      const assignedWordId = answers[blankId] ?? "";
      const assignedWord = words.find((word) => word.id === assignedWordId);
      return (
        <button
          key={`${sentence.id}-blank-${blankId}`}
          type="button"
          onDragOver={(event) => event.preventDefault()}
          onDrop={(event) => {
            event.preventDefault();
            const wordId = draggedWordId || selectedWordId;
            if (wordId) assign(blankId, wordId);
            setDraggedWordId("");
          }}
          onClick={() => {
            if (selectedWordId) assign(blankId, selectedWordId);
            else if (assignedWordId) {
              setUndoHistory((history) => [...history, answers]);
              setAnswers((previous) => {
                const next = { ...previous };
                delete next[blankId];
                return next;
              });
            }
          }}
          aria-label={t("activities.play.sentenceCompletion.blankLabel", {
            index: index + 1,
            value:
              assignedWord?.text ??
              t("activities.play.sentenceCompletion.emptyBlank"),
          })}
          className="mx-1 inline-flex min-h-10 min-w-24 max-w-full items-center justify-center rounded-lg border border-amber-300 bg-linear-to-br from-amber-100 via-orange-100 to-rose-100 px-3 align-middle text-center text-sm font-semibold text-dark shadow-sm outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
        >
          {assignedWord?.text ?? "________"}
        </button>
      );
    });
  }

  return (
    <PublicActivityLayout
      immersive
      title={
        activity?.version.name ?? t("activities.play.sentenceCompletion.title")
      }
      description={
        activity?.version.description ??
        t("activities.play.sentenceCompletion.description")
      }
      titleActions={
        <div className="flex shrink-0 items-center gap-2">
          <ActivitySoundToggle />
          <Link
            href={backHref}
            className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-border bg-surface px-3 py-2 text-sm font-medium text-muted hover:text-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
          >
            <ArrowLeft size={16} aria-hidden="true" />
            {backLabel}
          </Link>
        </div>
      }
    >
      {loading ? (
        <div
          role="status"
          className="rounded-xl bg-surface p-6 text-sm text-muted"
        >
          {t("play.loading")}
        </div>
      ) : error ? (
        <p
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          {error}
        </p>
      ) : activity ? (
        <div className="space-y-5">
          {phase === "ready" && (
            <div
              className={
                canParticipateInRanking
                  ? "grid grid-cols-1 gap-5"
                  : ""
              }
            >
              <section className="rounded-2xl border border-amber-200 bg-amber-50/60 p-6 shadow-sm sm:p-8">
                <div className="flex size-12 items-center justify-center rounded-2xl bg-amber-200/70 text-amber-900">
                  <Play size={24} aria-hidden="true" />
                </div>
                <h2 className="mt-4 text-xl font-bold text-dark">
                  {t("play.ready")}
                </h2>
                <p className="mt-2 text-base leading-7 text-muted">
                  {t("activities.play.sentenceCompletion.instructions")}
                </p>
                <div className="mt-5 grid gap-3 rounded-xl bg-background p-4 sm:grid-cols-2">
                  <div>
                    <p className="text-sm text-muted">
                      {t("activities.play.sentenceCompletion.sentences")}
                    </p>
                    <p className="mt-1 font-semibold text-dark">
                      {activity.version.content.sentences.length}
                    </p>
                  </div>
                </div>
                {!user && <AnonymousParticipantField value={participant.studentName} onChange={participant.setStudentName} />}
                {submitError && <p role="alert" className="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-700">{submitError}</p>}
                <button
                  type="button" disabled={!participant.isNameValid || starting}
                  onClick={() => void start()}
                  className="mt-6 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
                  style={{ color: "var(--primary-foreground)" }}
                >
                  <Play size={18} aria-hidden="true" />
                  {t("play.start")}
                </button>
                {!canParticipateInRanking && (
                  <p className="mt-3 text-xs text-muted">
                    {t("play.teacherTestNotice")}
                  </p>
                )}
              </section>
              {canParticipateInRanking && (
                <section className="rounded-2xl border border-[#244a7c]/20 bg-[#244a7c]/4 p-6 shadow-sm">
                  <div className="flex items-center gap-2">
                    <Trophy
                      size={20}
                      className="text-violet-700"
                      aria-hidden="true"
                    />
                    <h2 className="text-xl font-bold text-dark">
                      {t("play.ranking")}
                    </h2>
                  </div>
                  <p className="mt-1 text-sm text-muted">
                    {t("activities.play.sentenceCompletion.rankingHint")}
                  </p>
                  {rankingLoading ? (
                    <p role="status" className="mt-4 text-sm text-muted">
                      {t("play.loadingRanking")}
                    </p>
                  ) : rankingError ? (
                    <div>
                      <p role="alert" className="mt-4 text-sm text-amber-800">
                        {rankingError}
                      </p>
                      <button
                        type="button"
                        onClick={() => void loadRanking(activity.slug)}
                        className="mt-3 min-h-9 rounded-lg border border-violet-200 bg-white px-3 py-2 text-sm font-semibold text-violet-900"
                      >
                        {t("play.retry")}
                      </button>
                    </div>
                  ) : (
                    <RankingList ranking={ranking} />
                  )}
                </section>
              )}
            </div>
          )}
          {phase === "playing" && (
            <div className="space-y-5">
              <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface p-4">
                <div>
                  <p className="text-sm text-muted">{t("play.filledBlanks")}</p>
                  <p className="text-lg font-bold text-dark">
                    {Object.keys(answers).length} / {blanks.length}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void finishActivity(answers)}
                  disabled={submitting}
                  className="min-h-10 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
                  style={{ color: "var(--primary-foreground)" }}
                >
                  {t("play.finishAndCorrect")}
                </button>
              </section>
              <div className="grid min-w-0 gap-5 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
                <section className="order-1 rounded-2xl border border-amber-200 bg-amber-50/50 p-4 sm:p-6 lg:order-2 lg:sticky lg:top-5">
                  <h2 className="text-lg font-bold text-dark">
                    {t("activities.play.sentenceCompletion.wordBank")}
                  </h2>
                  <p className="mt-1 text-sm text-muted">
                    {t("activities.play.sentenceCompletion.wordBankHint")}
                  </p>
                  <button
                    type="button"
                    onClick={undoLastAction}
                    disabled={undoHistory.length === 0}
                    className="mt-3 inline-flex min-h-9 items-center gap-2 rounded-lg border border-border bg-background px-3 py-2 text-sm font-semibold text-dark transition hover:bg-muted/20 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Undo2 size={16} aria-hidden="true" />
                    {t("play.undo")}
                  </button>
                  <div className="mt-4 grid grid-cols-2 gap-2">
                    {words
                      .filter((word) => !assignedWords.has(word.id))
                      .map((word) => (
                        <button
                          key={word.id}
                          type="button"
                          draggable
                          onDragStart={() => setDraggedWordId(word.id)}
                          onClick={() =>
                            setSelectedWordId((current) =>
                              current === word.id ? "" : word.id,
                            )
                          }
                          aria-pressed={selectedWordId === word.id}
                          className={`min-h-14 min-w-0 w-full wrap-break-word rounded-xl border p-3 text-left text-sm font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring disabled:cursor-not-allowed disabled:opacity-50 ${selectedWordId === word.id ? "border-orange-500 bg-orange-200 text-dark ring-2 ring-orange-300/60" : "border-amber-300 bg-linear-to-br from-amber-100 via-orange-100 to-rose-100 text-dark shadow-sm hover:border-orange-400 hover:from-amber-200 hover:via-orange-200 hover:to-rose-200"}`}
                        >
                          {word.text}
                        </button>
                      ))}
                  </div>
                </section>
                <section className="order-2 min-w-0 rounded-2xl border border-sky-200 bg-sky-50/40 p-4 sm:p-6 lg:order-1">
                  <h2 className="text-lg font-bold text-dark">
                    {t("activities.play.sentenceCompletion.sentences")}
                  </h2>
                  <div className={`mt-3 grid min-w-0 grid-cols-1 gap-3 ${activity.version.content.sentences.length >= 12 ? "lg:grid-cols-2 xl:grid-cols-3" : activity.version.content.sentences.length >= 2 ? "lg:grid-cols-2" : ""}`}>
                    {activity.version.content.sentences.map(
                      (sentence, index) => (
                        <article
                          key={sentence.id}
                          className="min-w-0 rounded-xl border border-border bg-background p-3 sm:p-4"
                        >
                          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">
                            {t(
                              "activities.play.sentenceCompletion.sentenceNumber",
                              { index: index + 1 },
                            )}
                          </h3>
                          <p className="whitespace-normal break-words text-lg leading-relaxed text-dark sm:text-xl">
                            {renderSentence(sentence)}
                          </p>
                        </article>
                      ),
                    )}
                  </div>
                </section>
              </div>
            </div>
          )}
          {phase === "finished" && (
            <section className="rounded-2xl border border-border bg-surface p-5 shadow-sm sm:p-7">
              <ConfettiCelebration
                active={
                  canParticipateInRanking &&
                  result !== null &&
                  result.attempt.totalItems > 0 &&
                  result.attempt.correctCount === result.attempt.totalItems
                }
              />
              <h2 className="text-xl font-bold text-dark">
                {canParticipateInRanking ? t("play.result") : t("play.previewFinished")}
              </h2>
              {submitting ? (
                <p
                  role="status"
                  className="mt-3 flex items-center gap-2 text-sm text-muted"
                >
                  <LoaderCircle
                    size={18}
                    className="animate-spin"
                    aria-hidden="true"
                  />
                  {t("play.correcting")}
                </p>
              ) : result ? (
                <>
                  <p className="mt-3 text-3xl font-bold text-dark">
                    {result.attempt.score}/1000 {t("play.scoreSuffix")}
                  </p>
                  <p className="mt-2 text-sm text-muted">
                    {t("activities.play.sentenceCompletion.correctCount", {
                      correct: result.attempt.correctCount,
                      total: result.attempt.totalItems,
                    })}
                  </p>
                  <div className="mt-5 space-y-2">
                    <h3 className="text-sm font-bold text-dark">
                      {t("activities.play.sentenceCompletion.corrections")}
                    </h3>
                    {result.attempt.corrections.map((correction, index) => {
                      const selectedWord = correction.selectedId
                        ? words.find(
                            (word) => word.id === correction.selectedId,
                          )
                        : undefined;
                      const expectedWord = words.find(
                        (word) => word.id === correction.expectedId,
                      );
                      return (
                        <div
                          key={correction.itemId}
                          className="grid gap-2 rounded-xl border border-border p-3 sm:grid-cols-[auto_1fr_1fr] sm:items-center"
                        >
                          <span
                            className={`text-sm font-bold ${correction.isCorrect ? "text-emerald-700" : "text-red-700"}`}
                          >
                            {t(
                              "activities.play.sentenceCompletion.blankResult",
                              {
                                index: index + 1,
                                status: correction.isCorrect
                                  ? t("play.correct")
                                  : t("play.incorrect"),
                              },
                            )}
                          </span>
                          <div>
                            <p className="text-xs text-muted">
                              {t("play.yourAnswer")}
                            </p>
                            <p className="text-sm font-semibold text-dark">
                              {selectedWord?.text ??
                                t(
                                  "activities.play.sentenceCompletion.notFilled",
                                )}
                            </p>
                          </div>
                          <div>
                            <p className="text-xs text-muted">
                              {t("play.correctAnswer")}
                            </p>
                            <p className="text-sm font-semibold text-dark">
                              {expectedWord?.text ??
                                t(
                                  "activities.play.sentenceCompletion.unavailable",
                                )}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  <div className="mt-6 flex items-center gap-2">
                    <Trophy
                      size={20}
                      className="text-primary"
                      aria-hidden="true"
                    />
                    <h3 className="text-lg font-bold text-dark">
                      {t("play.rankingUpdated")}
                    </h3>
                  </div>
                  <RankingList ranking={result.ranking} />
                  <p className="mt-4 rounded-xl bg-background p-4 text-sm text-muted">
                    {result.isInRanking
                      ? t("play.rankingSuccess")
                      : t("play.rankingMiss")}
                  </p>
                </>
              ) : (
                <p className="mt-3 text-sm text-muted">
                  {submitError || t("play.previewFinished")}
                </p>
              )}
              {submitError && (
                <p role="alert" className="mt-3 text-sm text-red-600">
                  {submitError}
                </p>
              )}
              <button
                type="button"
                onClick={start}
                className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-white"
                style={{ color: "var(--primary-foreground)" }}
              >
                <Play size={17} aria-hidden="true" />
                {canParticipateInRanking ? t("play.retry") : t("play.testAgain")}
              </button>
            </section>
          )}
        </div>
      ) : null}
    </PublicActivityLayout>
  );
}