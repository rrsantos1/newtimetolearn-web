import { getPublicActivityExecutionService } from "@/modules/activities/services/getPublicActivityExecutionService";
import api from "@/lib/api";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/router";
import { useCallback, useEffect, useState } from "react";
import axios from "axios";
import { ArrowLeft, LoaderCircle, Play, Trophy } from "lucide-react";
import { ConfettiCelebration } from "@/modules/activities/components/ConfettiCelebration";
import { PublicActivityLayout } from "@/modules/activities/components/PublicActivityLayout";
import { useAuth } from "@/modules/auth/contexts/AuthContext";
import { useActivityParticipant } from "@/modules/activities/hooks/useActivityParticipant";
import { AnonymousParticipantField } from "@/modules/activities/components/AnonymousParticipantField";
import {
  submitMemoryAttemptService,
  type MemoryAttemptResult,
} from "@/modules/activities/services/submitMemoryAttemptService";
import {
  getMemoryRankingService,
  type MemoryRankingEntry,
} from "@/modules/activities/services/getMemoryRankingService";
import type { MemoryItemValue } from "@/modules/activities/schemas/createMemorySchema";
import { playActivitySound } from "@/modules/users/utils/activitySounds";
import { ActivitySoundToggle } from "@/modules/activities/components/ActivitySoundToggle";
import { useTranslation } from "@/hooks/useTranslation";
import { confirmActivityRanking } from "@/modules/activities/utils/confirmActivityRanking";

interface Pair {
  id: string;
  first: MemoryItemValue;
  second: MemoryItemValue;
}
interface ActivityResponse {
  success: true;
  data: {
    slug: string;
    type: string;
    version: {
      name: string;
      description: string | null;
      content: { pairs?: Pair[]; pairCount?: number };
    };
  };
}
interface Card {
  id: string;
  pairId?: string;
  item: MemoryItemValue;
}
type GamePhase = "ready" | "playing" | "finished";

function shuffle<T>(items: T[]): T[] {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const target = Math.floor(Math.random() * (index + 1));
    [result[index], result[target]] = [result[target]!, result[index]!];
  }
  return result;
}

function imageUrl(
  item: Extract<MemoryItemValue, { type: "image" }>,
): string | undefined {
  const base = process.env.NEXT_PUBLIC_B2_PUBLIC_BASE_URL?.replace(/\/$/, "");
  return base && item.storageKey ? `${base}/${item.storageKey}` : undefined;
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

function RankingList({ ranking }: Readonly<{ ranking: MemoryRankingEntry[] }>) {
  const { t } = useTranslation();
  if (ranking.length === 0) {
    return <p className="mt-3 text-sm text-muted">{t("play.noRanking")}</p>;
  }

  return (
    <ol className="mt-3 divide-y divide-border overflow-hidden rounded-xl border border-border">
      {ranking.slice(0, 5).map((entry) => (
        <li
          key={`${entry.position}-${entry.createdAt}`}
          className="flex items-center justify-between gap-3 px-4 py-3"
        >
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-bold text-dark">
              {entry.position}
            </span>
            <p className="truncate text-sm font-semibold text-dark">
              {entry.studentName}
            </p>
          </div>
          <span className="shrink-0 font-bold text-dark">
            {entry.score} pts
          </span>
        </li>
      ))}
    </ol>
  );
}

export default function MemoryGamePage() {
  const { t } = useTranslation();
  const router = useRouter();
  const { user } = useAuth();
  const participant = useActivityParticipant(user?.name);
  const canParticipateInRanking =
    !user ||
    user.roles.some((role) => ["STUDENT", "TEACHER", "ADMIN"].includes(role));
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
  const [activity, setActivity] = useState<ActivityResponse["data"] | null>(null);
  const [loadError, setLoadError] = useState("");
  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState("");
  const [phase, setPhase] = useState<GamePhase>("ready");
  const [cards, setCards] = useState<Card[]>([]);
  const [totalPairs, setTotalPairs] = useState(0);
  const [sessionToken, setSessionToken] = useState("");
  const [openIds, setOpenIds] = useState<string[]>([]);
  const [matchedCardIds, setMatchedCardIds] = useState<string[]>([]);
  const [wrongAttempts, setWrongAttempts] = useState(0);
  const [movePending, setMovePending] = useState(false);
  const [result, setResult] = useState<MemoryAttemptResult | null>(null);
  const [submitError, setSubmitError] = useState("");
  const [ranking, setRanking] = useState<MemoryRankingEntry[]>([]);
  const [rankingLoading, setRankingLoading] = useState(false);
  const [rankingError, setRankingError] = useState("");

  useEffect(() => {
    if (!cards.length || typeof window === "undefined") return;
    cards
      .filter(
        (
          card,
        ): card is Card & {
          item: Extract<MemoryItemValue, { type: "image" }>;
        } => card.item.type === "image",
      )
      .map((card) => imageUrl(card.item))
      .filter((url): url is string => Boolean(url))
      .forEach((url) => {
        const preloadedImage = new window.Image();
        preloadedImage.src = url;
      });
  }, [cards]);

  const loadRanking = useCallback(
    async (activitySlug: string): Promise<void> => {
      setRankingLoading(true);
      setRankingError("");
      try {
        setRanking(await getMemoryRankingService.execute(activitySlug));
      } catch (error: unknown) {
        setRankingError(getErrorMessage(error, t("play.loadingRanking")));
      } finally {
        setRankingLoading(false);
      }
    },
    [t],
  );

  useEffect(() => {
    if (!router.isReady || !slug) return;
    let active = true;
    void (async () => {
      try {
        const loaded = user
          ? (await api.get<ActivityResponse>(
                `/activities/${encodeURIComponent(slug)}`,
              )
            ).data.data
          : await getPublicActivityExecutionService.execute<
              ActivityResponse["data"]
            >(slug);
        if (!active) return;
        if (loaded.type !== "memory")
          throw new Error(t("activities.play.memory.typeError"));
        setActivity(loaded);
        if (canParticipateInRanking) void loadRanking(loaded.slug);
      } catch (error: unknown) {
        if (active)
          setLoadError(
            error instanceof Error &&
              error.message === t("activities.play.memory.typeError")
              ? error.message
              : getErrorMessage(error, t("activities.play.memory.loadError")),
          );
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [router.isReady, slug, user, canParticipateInRanking, loadRanking, t]);

  const finishGame = useCallback(
    async (automatic = false): Promise<void> => {
      if (phase !== "playing" || !activity) return;
      if (!automatic && openIds.length > 0) {
        setSubmitError(t("activities.play.memory.endAfterMove"));
        return;
      }
      const includeInRanking = confirmActivityRanking(isTeacherOrAdmin);
      setPhase("finished");
      setSubmitError("");
      if (!canParticipateInRanking) {
        setSubmitError(
          `${t("play.previewFinished")}. ${t("activities.play.memory.previewNotice")}`,
        );
        return;
      }
      if (!sessionToken) {
        setSubmitError(t("activities.play.memory.submitError"));
        return;
      }
      setMovePending(true);
      try {
        const submitted = await submitMemoryAttemptService.finish(
          activity.slug,
          sessionToken,
          participant.participantId || undefined,
          includeInRanking,
        );
        setResult(submitted);
        setRanking(submitted.ranking);
      } catch (error: unknown) {
        setSubmitError(
          getErrorMessage(error, t("activities.play.memory.submitError")),
        );
      } finally {
        setMovePending(false);
      }
    },
    [
      activity,
      canParticipateInRanking,
      isTeacherOrAdmin,
      openIds.length,
      participant.participantId,
      phase,
      sessionToken,
      t,
    ],
  );

  async function startGame(): Promise<void> {
    if (!activity) return;
    setStarting(true);
    setStartError("");
    setOpenIds([]);
    setMatchedCardIds([]);
    setWrongAttempts(0);
    setResult(null);
    setSubmitError("");
    try {
      if (canParticipateInRanking) {
        const session = await submitMemoryAttemptService.start(
          activity.slug,
          participant.payload(),
        );
        setSessionToken(session.sessionToken);
        setTotalPairs(session.totalPairs);
        setCards(
          session.cards.map((card) => ({ id: card.cardId, item: card.item })),
        );
      } else {
        const pairs = activity.version.content.pairs ?? [];
        setSessionToken("");
        setTotalPairs(pairs.length);
        setCards(
          shuffle(
            pairs.flatMap((pair) => [
              { id: `${pair.id}-first`, pairId: pair.id, item: pair.first },
              { id: `${pair.id}-second`, pairId: pair.id, item: pair.second },
            ]),
          ),
        );
      }
      setPhase("playing");
    } catch (error: unknown) {
      setStartError(
        getErrorMessage(error, t("activities.play.memory.loadError")),
      );
    } finally {
      setStarting(false);
    }
  }

  async function selectCard(card: Card): Promise<void> {
    if (
      phase !== "playing" ||
      movePending ||
      matchedCardIds.includes(card.id) ||
      openIds.includes(card.id) ||
      openIds.length >= 2
    )
      return;
    const nextOpen = [...openIds, card.id];
    setOpenIds(nextOpen);

    if (!canParticipateInRanking) {
      if (nextOpen.length !== 2) return;
      const selected = nextOpen
        .map((id) => cards.find((item) => item.id === id))
        .filter((item): item is Card => Boolean(item));
      if (selected.length === 2 && selected[0].pairId === selected[1].pairId) {
        setMatchedCardIds((current) => [...current, ...nextOpen]);
        setOpenIds([]);
        playActivitySound("success");
        if ((matchedCardIds.length + 2) / 2 === totalPairs)
          void finishGame(true);
      } else {
        setWrongAttempts((current) => current + 1);
        playActivitySound("error");
        window.setTimeout(() => setOpenIds([]), 1500);
      }
      return;
    }

    if (!sessionToken) {
      setOpenIds([]);
      setSubmitError(t("activities.play.memory.submitError"));
      return;
    }

    setMovePending(true);
    try {
      const move = await submitMemoryAttemptService.flip(
        activity?.slug ?? "",
        sessionToken,
        card.id,
        participant.participantId || undefined,
      );
      setWrongAttempts(move.wrongAttempts);
      if (move.awaitingSecond) return;
      if (move.matched) {
        setMatchedCardIds((current) => [...current, ...move.matchedCardIds]);
        setOpenIds([]);
        playActivitySound("success");
        if (move.matchedPairs === move.totalPairs) void finishGame(true);
      } else {
        playActivitySound("error");
        window.setTimeout(() => setOpenIds([]), 1500);
      }
    } catch (error: unknown) {
      setOpenIds([]);
      setSubmitError(
        getErrorMessage(error, t("activities.play.memory.submitError")),
      );
    } finally {
      setMovePending(false);
    }
  }

  const pairCount =
    activity?.version.content.pairCount ??
    activity?.version.content.pairs?.length ??
    0;
  const matchedPairsCount = matchedCardIds.length / 2;
  const visibleIds = new Set([...openIds, ...matchedCardIds]);

  return (
    <PublicActivityLayout
      immersive
      title={activity?.version.name ?? t("activities.type.memory")}
      description={activity?.version.description ?? t("play.readyDescription")}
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
      ) : loadError ? (
        <p
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          {loadError}
        </p>
      ) : activity ? (
        <div className="space-y-5">
          {phase === "ready" && (
            <div
              className={
                canParticipateInRanking ? "grid grid-cols-1 gap-5" : ""
              }
            >
              <section className="rounded-2xl border border-amber-200 bg-amber-50/60 p-6 shadow-sm sm:p-8">
                <div className="flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                  <Play size={24} aria-hidden="true" />
                </div>
                <h2 className="mt-4 text-xl font-bold text-dark">
                  {t("play.readyTitle")}
                </h2>
                <p className="mt-2 text-base leading-7 text-muted">
                  {t("activities.play.memory.instruction")}
                </p>
                <div className="mt-5 grid gap-3 rounded-xl bg-background p-4 sm:grid-cols-2">
                  <div>
                    <p className="text-sm text-muted">
                      {t("activities.play.memory.pairCount")}
                    </p>
                    <p className="mt-1 font-semibold text-dark">{pairCount}</p>
                  </div>
                </div>
                {!user && (
                  <AnonymousParticipantField
                    value={participant.studentName}
                    onChange={participant.setStudentName}
                  />
                )}
                {startError && (
                  <p role="alert" className="mt-3 text-sm text-red-700">
                    {startError}
                  </p>
                )}
                <button
                  type="button"
                  disabled={!participant.isNameValid || starting}
                  onClick={() => void startGame()}
                  className="mt-6 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 font-semibold text-white transition hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring disabled:cursor-not-allowed disabled:opacity-60"
                  style={{ color: "var(--primary-foreground)" }}
                >
                  {starting ? (
                    <LoaderCircle
                      size={18}
                      className="animate-spin"
                      aria-hidden="true"
                    />
                  ) : (
                    <Play size={18} aria-hidden="true" />
                  )}
                  {t("play.start")}
                </button>
                {!canParticipateInRanking && (
                  <p className="mt-3 text-xs text-muted">
                    {t("play.teacherTestNotice")}
                  </p>
                )}
              </section>

              {canParticipateInRanking && (
                <section className="rounded-2xl border border-[#244a7c]/20 bg-[#244a7c]/4 p-6 shadow-sm sm:p-7">
                  <div className="flex items-center gap-2">
                    <Trophy
                      size={21}
                      className="text-primary"
                      aria-hidden="true"
                    />
                    <h2 className="text-xl font-bold text-dark">
                      {t("play.rankingCurrent")}
                    </h2>
                  </div>
                  <p className="mt-1 text-sm text-muted">
                    {t("play.bestScoresHint")}
                  </p>
                  {rankingLoading ? (
                    <div
                      role="status"
                      className="mt-5 flex items-center gap-2 text-sm text-muted"
                    >
                      <LoaderCircle
                        size={17}
                        className="animate-spin"
                        aria-hidden="true"
                      />
                      {t("play.loadingRanking")}
                    </div>
                  ) : rankingError ? (
                    <div>
                      <p role="alert" className="mt-4 text-sm text-amber-800">
                        {rankingError}
                      </p>
                      <button
                        type="button"
                        onClick={() => void loadRanking(activity.slug)}
                        className="mt-3 min-h-10 rounded-lg border border-border px-3 py-2 text-sm font-semibold text-dark hover:bg-background"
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
            <>
              <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-surface p-4 sm:p-5">
                <div>
                  <p className="text-sm text-muted">
                    {t("activities.play.memory.pairsFound")}
                  </p>
                  <p className="text-xl font-bold text-dark">
                    {matchedPairsCount} / {totalPairs}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-muted">{t("play.errors")}</p>
                  <p className="text-xl font-bold text-dark">{wrongAttempts}</p>
                </div>
                <button
                  type="button"
                  disabled={movePending}
                  onClick={() => {
                    if (window.confirm(t("activities.play.memory.endConfirm")))
                      void finishGame();
                  }}
                  className="min-h-10 rounded-xl border border-border px-4 py-2 text-sm font-semibold text-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring disabled:opacity-50"
                >
                  {t("activities.play.memory.endGame")}
                </button>
              </section>
              {submitError && (
                <p
                  role="alert"
                  className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800"
                >
                  {submitError}
                </p>
              )}
              <div
                className={`grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-6 ${cards.length > 24 ? "2xl:grid-cols-10" : cards.length > 18 ? "2xl:grid-cols-8" : "2xl:grid-cols-6"}`}
              >
                {cards.map((card) => {
                  const visible = visibleIds.has(card.id);
                  return (
                    <button
                      type="button"
                      key={card.id}
                      onClick={() => void selectCard(card)}
                      disabled={
                        movePending ||
                        matchedCardIds.includes(card.id) ||
                        (openIds.length >= 2 && !openIds.includes(card.id))
                      }
                      aria-label={
                        visible
                          ? card.item.type === "text"
                            ? card.item.value
                            : card.item.altText ||
                              t("activities.play.memory.imageAlt")
                          : t("activities.play.memory.revealCard")
                      }
                      className={`flex aspect-4/3 min-h-20 items-center justify-center overflow-hidden rounded-2xl border p-1.5 text-center transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring sm:min-h-24 sm:p-2 ${visible ? "border-amber-400 bg-amber-100 text-amber-950 shadow-sm" : "border-sky-300 bg-sky-200 text-sky-900 shadow-sm hover:bg-sky-300"}`}
                    >
                      {visible ? (
                        card.item.type === "text" ? (
                          <span className="wrap-break-word text-sm font-semibold sm:text-base">
                            {card.item.value}
                          </span>
                        ) : imageUrl(card.item) ? (
                          <span className="relative block h-full min-h-28 w-full sm:min-h-36">
                            <Image
                              src={imageUrl(card.item)!}
                              alt={card.item.altText}
                              fill
                              sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, (max-width: 1536px) 25vw, 20vw"
                              className="object-contain p-1.5 sm:p-2"
                              quality={95}
                            />
                          </span>
                        ) : (
                          <span className="text-xs text-red-700">
                            {t("activities.play.memory.unavailableImage")}
                          </span>
                        )
                      ) : (
                        <span aria-hidden="true" className="text-3xl font-bold">
                          ?
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {phase === "finished" && (
            <section className="rounded-2xl border border-emerald-200 bg-emerald-50/40 p-5 shadow-sm sm:p-7">
              <ConfettiCelebration
                active={
                  canParticipateInRanking &&
                  result !== null &&
                  result.attempt.totalPairs > 0 &&
                  result.attempt.matchedPairs === result.attempt.totalPairs
                }
              />
              <h2 className="text-xl font-bold text-dark">
                {canParticipateInRanking
                  ? t("play.result")
                  : t("play.previewFinished")}
              </h2>
              {result ? (
                <>
                  <p className="mt-3 text-3xl font-bold text-dark">
                    {result.attempt.score}/1000{" "}
                    {t("activities.play.memory.points")}
                  </p>
                  <p className="mt-2 text-sm text-muted">
                    {t("activities.play.memory.resultSummary", {
                      matched: result.attempt.matchedPairs,
                      total: result.attempt.totalPairs,
                      errors: result.attempt.wrongAttempts,
                    })}
                  </p>
                  <div className="mt-6">
                    <div className="flex items-center gap-2">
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
                  </div>
                  <p
                    className={`mt-4 rounded-xl px-4 py-3 text-sm font-semibold ${result.isInRanking ? "bg-emerald-50 text-emerald-800" : "bg-background text-muted"}`}
                  >
                    {result.isInRanking
                      ? t("play.rankingSuccess")
                      : t("play.rankingMiss")}
                  </p>
                </>
              ) : (
                <p className="mt-3 text-sm text-muted">
                  {submitError ||
                    (movePending
                      ? t("activities.play.memory.savingResult")
                      : t("activities.play.memory.submitError"))}
                </p>
              )}
              {!canParticipateInRanking && (
                <p className="mt-3 text-sm text-muted">
                  {submitError || t("activities.play.memory.teacherPreview")}
                </p>
              )}
              <div className="mt-6 flex flex-col gap-3 sm:flex-row">
                <button
                  type="button"
                  onClick={() => {
                    setPhase("ready");
                    setCards([]);
                    setSessionToken("");
                  }}
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 font-semibold text-white transition hover:bg-primary-hover"
                  style={{ color: "var(--primary-foreground)" }}
                >
                  <Play size={17} aria-hidden="true" />
                  {canParticipateInRanking
                    ? t("play.playAgain")
                    : t("play.tryAgain")}
                </button>
              </div>
            </section>
          )}
        </div>
      ) : null}
    </PublicActivityLayout>
  );
}
