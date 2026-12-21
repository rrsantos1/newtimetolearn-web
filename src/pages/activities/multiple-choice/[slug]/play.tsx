import { getPublicActivityExecutionService } from "@/modules/activities/services/getPublicActivityExecutionService";
import Image from "next/image";
import { useTranslation } from "@/hooks/useTranslation";
import { confirmActivityRanking } from "@/modules/activities/utils/confirmActivityRanking";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/router";
import api from "@/lib/api";
import axios from "axios";
import { ArrowLeft, LoaderCircle, Play, Trophy } from "lucide-react";
import { PublicActivityLayout } from "@/modules/activities/components/PublicActivityLayout";
import { useAuth } from "@/modules/auth/contexts/AuthContext";
import { useActivityParticipant } from "@/modules/activities/hooks/useActivityParticipant";
import { AnonymousParticipantField } from "@/modules/activities/components/AnonymousParticipantField";
import { ActivitySoundToggle } from "@/modules/activities/components/ActivitySoundToggle";
import { ConfettiCelebration } from "@/modules/activities/components/ConfettiCelebration";
import { playActivitySound } from "@/modules/users/utils/activitySounds";
import {
  dragDropActivityService,
  type DragDropAnswer,
  type DragDropAttemptResult,
  type DragDropRankingEntry,
} from "@/modules/activities/services/dragDropActivityService";


type Item =
  | { id: string; type: "text"; value: string }
  | {
      id: string;
      type: "image";
      storageKey: string;
      altText: string;
      publicUrl?: string;
    };
interface Pair {
  id?: string;
  source: Item;
  target: Item;
}
interface ActivityResponse {
  success: true;
  data: {
    slug: string;
    type: string;
    version: {
      versionNumber: number;
      name: string;
      description: string | null;
      content: { pairs: Pair[] };
    };
  };
}
type Phase = "ready" | "playing" | "finished";
const OPTION_CARD_COLORS = [
  "border-sky-300 bg-linear-to-br from-cyan-100 via-sky-100 to-indigo-100 hover:border-indigo-400 hover:from-cyan-200 hover:via-sky-200 hover:to-indigo-200",
  "border-amber-300 bg-linear-to-br from-amber-100 via-orange-100 to-rose-100 hover:border-orange-400 hover:from-amber-200 hover:via-orange-200 hover:to-rose-200",
  "border-emerald-300 bg-linear-to-br from-emerald-100 via-teal-100 to-cyan-100 hover:border-teal-400 hover:from-emerald-200 hover:via-teal-200 hover:to-cyan-200",
  "border-violet-300 bg-linear-to-br from-violet-100 via-purple-100 to-fuchsia-100 hover:border-purple-400 hover:from-violet-200 hover:via-purple-200 hover:to-fuchsia-200",
  "border-lime-300 bg-linear-to-br from-lime-100 via-yellow-100 to-amber-100 hover:border-yellow-400 hover:from-lime-200 hover:via-yellow-200 hover:to-amber-200",
  "border-rose-300 bg-linear-to-br from-rose-100 via-pink-100 to-orange-100 hover:border-pink-400 hover:from-rose-200 hover:via-pink-200 hover:to-orange-200",
];

function shuffle<T>(items: T[]): T[] {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const target = Math.floor(Math.random() * (index + 1));
    [result[index], result[target]] = [result[target]!, result[index]!];
  }
  return result;
}
function message(error: unknown, fallback: string): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as
      | { error?: { message?: string }; message?: string }
      | undefined;
    return data?.error?.message ?? data?.message ?? fallback;
  }
  return fallback;
}
function getOptionKey(item: Item): string {
  return item.type === "text"
    ? `text:${item.value.trim().toLocaleLowerCase("pt-BR")}`
    : `image:${item.storageKey}`;
}
function imageUrl(item: Extract<Item, { type: "image" }>): string | null {
  if (item.publicUrl) return item.publicUrl;
  const base = process.env.NEXT_PUBLIC_B2_PUBLIC_BASE_URL?.replace(/\/$/, "");
  return base ? `${base}/${item.storageKey}` : null;
}
function ItemView({
  item,
  emphasized = false,
}: Readonly<{ item: Item; emphasized?: boolean }>) {
  const { t } = useTranslation();
  if (item.type === "text")
    return (
      <span
        className={`wrap-break-word ${emphasized ? "text-xl font-extrabold tracking-wide text-orange-800 sm:text-2xl motion-safe:animate-pulse" : "text-base font-semibold text-dark"}`}
      >
        {item.value}
      </span>
    );
  const src = imageUrl(item);
  return src ? (
    <span className="relative block aspect-video w-full overflow-hidden rounded-lg">
      <Image
        src={src}
        alt={item.altText || t("activities.type.multipleChoice")}
        fill
        sizes="(max-width: 640px) 90vw, 40vw"
        className="object-contain"
        quality={95}
      />
    </span>
  ) : (
    <span className="text-sm text-muted">
      {t("activities.play.multipleChoice.imageUnavailable")}
    </span>
  );
}
function Ranking({ entries }: Readonly<{ entries: DragDropRankingEntry[] }>) {
  const { t } = useTranslation();
  if (entries.length === 0)
    return <p className="mt-3 text-sm text-muted">{t("play.noRanking")}</p>;
  return (
    <ol className="mt-3 divide-y divide-border rounded-xl border border-border">
      {entries.slice(0, 5).map((entry) => (
        <li
          key={`${entry.position}-${entry.createdAt}`}
          className="flex items-center justify-between gap-3 px-3 py-3"
        >
          <span className="min-w-0 truncate text-sm font-semibold text-dark">
            {entry.position}. {entry.studentName}
          </span>
          <span className="shrink-0 text-sm font-bold text-dark">
            {entry.score} pts
          </span>
        </li>
      ))}
    </ol>
  );
}

export default function MultipleChoicePlayPage() {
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
  const [questions, setQuestions] = useState<Pair[]>([]);
  const [options, setOptions] = useState<Item[]>([]);
  const [phase, setPhase] = useState<Phase>("ready");
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedId, setSelectedId] = useState("");
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [sessionToken, setSessionToken] = useState("");
  const [starting, setStarting] = useState(false);
  const [result, setResult] = useState<DragDropAttemptResult | null>(null);
  const [ranking, setRanking] = useState<DragDropRankingEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [includeInRanking, setIncludeInRanking] = useState(true);
  const [error, setError] = useState("");
  const [submitError, setSubmitError] = useState("");
  const current = questions[currentIndex];
  const selectedAnswers = useMemo(() => Object.keys(answers).length, [answers]);

  const loadRanking = useCallback(
    async (activitySlug: string) => {
      if (!canParticipateInRanking) return;
      try {
        setRanking(
          await dragDropActivityService.getRanking(
            activitySlug,
            "multiple-choice",
          ),
        );
      } catch (loadError: unknown) {
        setSubmitError(
          message(loadError, t("activities.play.multipleChoice.rankingError")),
        );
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
        if (loaded.type !== "multiple_choice")
          throw new Error(t("activities.play.multipleChoice.typeError"));
        setActivity(loaded);
        const normalized = loaded.version.content.pairs.map((pair, index) => ({
          source: {
            ...pair.source,
            id: pair.source.id || `preview-source-${pair.id ?? index}`,
          } as Item,
          target: {
            ...pair.target,
            id: pair.target.id || `preview-target-${pair.id ?? index}`,
          } as Item,
        }));
        setQuestions(shuffle(normalized));
        const uniqueOptions = [
          ...new Map(
            normalized.map(
              (pair) => [getOptionKey(pair.target), pair.target] as const,
            ),
          ).values(),
        ];
        setOptions(shuffle(uniqueOptions));
        if (canParticipateInRanking) void loadRanking(loaded.slug);
      } catch (loadError: unknown) {
        if (active)
          setError(
            message(loadError, t("activities.play.multipleChoice.loadError")),
          );
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [canParticipateInRanking, loadRanking, router.isReady, slug, user, t, participant]);

  const finish = useCallback(
    async (finalAnswers: Record<string, string>) => {
      if (!activity || phase !== "playing" || submitting) return;
      const shouldIncludeInRanking = confirmActivityRanking(isTeacherOrAdmin);
    setIncludeInRanking(shouldIncludeInRanking);
    setPhase("finished");
      if (!canParticipateInRanking) return;
      setSubmitting(true);
      setSubmitError("");
      try {
        const payload: DragDropAnswer[] = Object.entries(finalAnswers).map(
          ([itemId, selectedIdValue]) => ({
            itemId,
            selectedId: selectedIdValue,
          }),
        );
        const submitted = await dragDropActivityService.submit(
          activity.slug,
          "multiple-choice",
          payload,
          sessionToken,
          { ...participant.payload(), includeInRanking: shouldIncludeInRanking },
        );
        setResult(submitted);
        setRanking(submitted.ranking);
        if (
          submitted.attempt.correctCount > 0 &&
          submitted.attempt.correctCount < submitted.attempt.totalItems
        )
          playActivitySound("success");
        else if (submitted.attempt.correctCount === 0)
          playActivitySound("error");
        else playActivitySound("error");
      } catch (submitFailure: unknown) {
        setSubmitError(
          message(
            submitFailure,
            t("activities.play.multipleChoice.submitError"),
          ),
        );
      } finally {
        setSubmitting(false);
      }
    },
    [activity, canParticipateInRanking, phase, sessionToken, submitting, t, participant],
  );

  async function start(): Promise<void> {
    if (!activity || starting) return;
    setStarting(true);
    setSubmitError("");
    try {
      const session = canParticipateInRanking
        ? await dragDropActivityService.startWithIdentifiers(activity.slug, "multiple-choice", participant.payload())
        : null;
      if (
        canParticipateInRanking &&
        (!session?.executionItems || session.versionNumber !== activity.version.versionNumber)
      ) {
        throw new Error(t("activities.play.multipleChoice.submitError"));
      }
      if (session?.executionItems) {
        const sourceIds = new Map<string, string>(
          session.executionItems.sources.map((item): [string, string] => [item.key, item.id]),
        );
        const targetIds = new Map<string, string>(
          session.executionItems.targets.map((item): [string, string] => [item.key, item.id]),
        );
        if (
          sourceIds.size !== questions.length ||
          targetIds.size !== options.length ||
          questions.some((question) => !sourceIds.has(getOptionKey(question.source))) ||
          options.some((option) => !targetIds.has(getOptionKey(option)))
        ) {
          throw new Error(t("activities.play.multipleChoice.submitError"));
        }
        setQuestions((previous) => previous.map((question) => ({
          ...question,
          source: {
            ...question.source,
            id: sourceIds.get(getOptionKey(question.source)) ?? question.source.id,
          },
          target: {
            ...question.target,
            id: targetIds.get(getOptionKey(question.target)) ?? question.target.id,
          },
        })));
        setOptions((previous) => previous.map((option) => ({
          ...option,
          id: targetIds.get(getOptionKey(option)) ?? option.id,
        })));
      }
      setSessionToken(session?.sessionToken ?? "");
      setAnswers({});
      setSelectedId("");
      setCurrentIndex(0);
      setResult(null);
      setPhase("playing");
    } catch (startFailure: unknown) {
      setSubmitError(message(startFailure, t("activities.play.multipleChoice.submitError")));
    } finally {
      setStarting(false);
    }
  }

  function confirmAnswer(): void {
    if (!current || !selectedId) return;
    const nextAnswers = { ...answers, [current.source.id]: selectedId };
    setAnswers(nextAnswers);
    setSelectedId("");
    if (currentIndex + 1 >= questions.length) void finish(nextAnswers);
    else setCurrentIndex((value) => value + 1);
  }

  const correctCount = result?.attempt.correctCount ?? 0;
  return (
    <PublicActivityLayout
      immersive
      title={
        activity?.version.name ?? t("activities.play.multipleChoice.title")
      }
      description={
        activity?.version.description ??
        t("activities.play.multipleChoice.description")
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
        <p
          role="status"
          className="rounded-xl bg-surface p-6 text-sm text-muted"
        >
          {t("play.loading")}
        </p>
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
              <section className="rounded-2xl border border-orange-200 bg-orange-50/50 p-6 shadow-sm sm:p-8">
                <div className="flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                  <Play size={24} aria-hidden="true" />
                </div>
                <h2 className="mt-4 text-xl font-bold text-dark">
                  {t("play.readyTitleSimple")}
                </h2>
                <p className="mt-2 text-base leading-7 text-muted">
                  {t("activities.play.multipleChoice.instructions")}
                </p>
                <div className="mt-5 grid gap-3 rounded-xl bg-background p-4 sm:grid-cols-2">
                  <div>
                    <p className="text-sm text-muted">
                      {t("activities.play.multipleChoice.questions")}
                    </p>
                    <p className="mt-1 font-semibold text-dark">
                      {questions.length}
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
                      className="text-primary"
                      aria-hidden="true"
                    />
                    <h2 className="text-xl font-bold text-dark">
                      {t("play.ranking")}
                    </h2>
                  </div>
                  <Ranking entries={ranking} />
                </section>
              )}
            </div>
          )}
          {phase === "playing" && current && (
            <div className="space-y-5">
              <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface p-4">
                <div>
                  <p className="text-sm text-muted">
                    {t("activities.play.multipleChoice.question")}
                  </p>
                  <p className="text-lg font-bold text-dark">
                    {currentIndex + 1} de {questions.length}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-muted">
                    {t("activities.play.multipleChoice.answered")}
                  </p>
                  <p className="text-lg font-bold text-dark">
                    {selectedAnswers} de {questions.length}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void finish(answers)}
                  disabled={submitting}
                  className="min-h-10 rounded-xl border border-border px-4 py-2 text-sm font-semibold text-dark disabled:opacity-50"
                >
                  {t("activities.play.multipleChoice.finish")}
                </button>
              </section>
              <section className="rounded-2xl border border-border bg-surface p-5 sm:p-7">
                <p className="text-lg font-extrabold uppercase tracking-wide text-primary sm:text-xl">
                  {t("activities.play.multipleChoice.prompt")}
                </p>
                <div className="mt-7 rounded-xl border border-orange-200 bg-orange-50 p-6 text-center sm:mt-8 sm:p-8">
                  <ItemView item={current.source} emphasized />
                </div>                
                <div className={`mt-7 grid gap-3 sm:mt-8 ${options.length >= 9 ? "sm:grid-cols-2 lg:grid-cols-3" : "sm:grid-cols-2"}`}>
                  {options.map((option, index) => (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() => setSelectedId(option.id)}
                      aria-pressed={selectedId === option.id}
                      className={`min-h-20 rounded-xl border p-4 text-left shadow-sm transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring ${selectedId === option.id ? "border-orange-500 bg-orange-100 ring-2 ring-orange-300/60" : OPTION_CARD_COLORS[index % OPTION_CARD_COLORS.length]}`}
                    >
                      <ItemView item={option} />
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={confirmAnswer}
                  disabled={!selectedId}
                  className="mt-6 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-40"
                  style={{ color: "var(--primary-foreground)" }}
                >
                  {currentIndex + 1 === questions.length
                    ? t("play.complete")
                    : t("play.confirmAdvance")}
                </button>
              </section>
            </div>
          )}
          {phase === "finished" && (
            <section className="rounded-2xl border border-emerald-200 bg-emerald-50/40 p-5 shadow-sm sm:p-7">
              <ConfettiCelebration
                active={
                  canParticipateInRanking &&
                  result !== null &&
                  result.attempt.totalItems > 0 &&
                  correctCount === result.attempt.totalItems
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
                    {t("activities.play.multipleChoice.correctCount", {
                      correct: correctCount,
                      total: result.attempt.totalItems,
                    })}
                  </p>
                  <div className="mt-5 space-y-2">
                    <h3 className="text-sm font-bold text-dark">
                      {t("activities.play.multipleChoice.corrections")}
                    </h3>
                    {result.attempt.corrections.map((correction, index) => {
                      const question = questions.find(
                        (pair) => pair.source.id === correction.itemId,
                      );
                      const selected = options.find(
                        (item) => item.id === correction.selectedId,
                      );
                      const expected = options.find(
                        (item) => item.id === correction.expectedId,
                      );
                      return (
                        <div
                          key={correction.itemId}
                          className="rounded-xl border border-border bg-surface p-3"
                        >
                          <div className="grid gap-3 sm:grid-cols-[1fr_1fr]">
                            <div>
                              <p className="mb-1 text-xs text-muted">
                                {t(
                                  "activities.play.multipleChoice.questionNumber",
                                  { index: index + 1 },
                                )}
                              </p>
                              {question && <ItemView item={question.source} />}
                            </div>
                            <div>
                              <p className="mb-1 text-xs text-muted">
                                {correction.isCorrect
                                  ? t(
                                      "activities.play.multipleChoice.correctAnswer",
                                    )
                                  : t("play.yourAnswer")}
                              </p>
                              {selected ? (
                                <ItemView item={selected} />
                              ) : (
                                <span className="text-sm text-muted">
                                  {t("play.unanswered")}
                                </span>
                              )}
                              {!correction.isCorrect && expected && (
                                <div className="mt-2 rounded-lg bg-emerald-50 p-2">
                                  <p className="mb-1 text-xs font-semibold text-emerald-800">
                                    {t(
                                      "activities.play.multipleChoice.expectedAnswer",
                                    )}
                                  </p>
                                  <ItemView item={expected} />
                                </div>
                              )}
                            </div>
                          </div>
                          <p
                            className={`mt-2 text-sm font-semibold ${correction.isCorrect ? "text-emerald-700" : "text-red-700"}`}
                          >
                            {correction.isCorrect
                              ? t("play.correct")
                              : t("play.incorrect")}
                          </p>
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
                  <Ranking entries={result.ranking} />
                  <p className="mt-4 rounded-xl bg-background p-4 text-sm text-muted">
                    {result.isInRanking
                      ? t("play.rankingSuccess")
                      : t("play.rankingMiss")}
                  </p>
                </>
              ) : (
                <p role="alert" className="mt-3 text-sm text-red-600">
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
                {t("play.retry")}
              </button>
            </section>
          )}
        </div>
      ) : null}
    </PublicActivityLayout>
  );
}