import { getPublicActivityExecutionService } from "@/modules/activities/services/getPublicActivityExecutionService";
import Image from "next/image";
import Link from "next/link";
import { playActivitySound } from "@/modules/users/utils/activitySounds";
import { useRouter } from "next/router";
import api from "@/lib/api";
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
} from "@/modules/activities/services/dragDropActivityService";
import type { DragDropAnswer } from "@/modules/activities/services/dragDropActivityService";

import { useTranslation } from "@/hooks/useTranslation";
import { confirmActivityRanking } from "@/modules/activities/utils/confirmActivityRanking";

type DragItem =
  | { id?: string; type: "text"; value: string }
  | {
      id?: string;
      type: "image";
      storageKey: string;
      altText: string;
      publicUrl?: string;
    };
interface MatchingPair {
  id?: string;
  source: DragItem;
  target: DragItem;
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
      content: { pairs: MatchingPair[] };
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
function getDragItemKey(item: DragItem): string {
  return item.type === "text"
    ? `text:${item.value.trim().toLocaleLowerCase("pt-BR")}`
    : `image:${item.storageKey}`;
}
function imageUrl(item: Extract<DragItem, { type: "image" }>): string | null {
  if (item.publicUrl) return item.publicUrl;
  const base = process.env.NEXT_PUBLIC_B2_PUBLIC_BASE_URL?.replace(/\/$/, "");
  return base ? `${base}/${item.storageKey}` : null;
}
function ItemView({
  item,
  compact = false,
}: Readonly<{ item: DragItem; compact?: boolean }>) {
  const { t } = useTranslation();
  if (item.type === "text")
    return (
      <span className="wrap-break-word text-base font-semibold text-dark sm:text-lg">
        {item.value}
      </span>
    );
  const src = imageUrl(item);
  return src ? (
    <span
      className={`relative block w-full overflow-hidden rounded-lg bg-background ${compact ? "aspect-4/3 h-24 sm:h-28" : "aspect-4/3 min-h-36 sm:min-h-44"}`}
    >
      <Image
        src={src}
        alt={item.altText || t("activities.type.wordMatching")}
        fill
        sizes={compact ? "(max-width: 640px) 40vw, (max-width: 1024px) 30vw, 20vw" : "(max-width: 640px) 90vw, (max-width: 1024px) 45vw, 35vw"}
        quality={95}
        className="object-contain"
      />
    </span>
  ) : (
    <span className="text-sm text-muted">
      {t("activities.play.wordMatching.imageUnavailable")}
    </span>
  );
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

export default function WordMatchingPlayPage() {
  const { t } = useTranslation();
  const router = useRouter();
  const { user } = useAuth();
  const participant = useActivityParticipant(user?.name);
  const canParticipateInRanking = !user || user.roles.some((role) => ["STUDENT", "TEACHER", "ADMIN"].includes(role));
  const isTeacherOrAdmin = user?.roles.some((role) => role === "TEACHER" || role === "ADMIN") ?? false;
  const backHref = !user ? "/" : user.roles.includes("TEACHER") ? "/teacher" : user.roles.includes("ADMIN") ? "/admin" : "/student/activities";
  const backLabel = !user ? t("play.home") : t("play.back");
  const slug = typeof router.query.slug === "string" ? router.query.slug : "";
  const [activity, setActivity] = useState<ActivityResponse["data"] | null>(
    null,
  );
  const [sources, setSources] = useState<DragItem[]>([]);
  const [targets, setTargets] = useState<DragItem[]>([]);
  const [phase, setPhase] = useState<Phase>("ready");
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [answerHistory, setAnswerHistory] = useState<Record<string, string>[]>([]);
  const [selectedSourceId, setSelectedSourceId] = useState("");
  const [draggedSourceId, setDraggedSourceId] = useState("");
  const [sessionToken, setSessionToken] = useState("");
  const [starting, setStarting] = useState(false);
  const [result, setResult] = useState<DragDropAttemptResult | null>(null);
  const [ranking, setRanking] = useState<DragDropRankingEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [rankingLoading, setRankingLoading] = useState(false);
  const [error, setError] = useState("");
  const [submitError, setSubmitError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const assignedSources = useMemo(
    () => new Set(Object.keys(answers)),
    [answers],
  );
  const correctPreviewCount = result?.attempt.correctCount ?? 0;

  const loadRanking = useCallback(
    async (activitySlug: string) => {
      if (!canParticipateInRanking) return;
      setRankingLoading(true);
      try {
        setRanking(
          await dragDropActivityService.getRanking(
            activitySlug,
            "word-matching",
          ),
        );
      } catch (loadError: unknown) {
        setSubmitError(getErrorMessage(loadError, t("play.loadingRanking")));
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
        if (loaded.type !== "word_matching")
          throw new Error(t("activities.play.wordMatching.typeError"));
        const normalized = loaded.version.content.pairs.map((pair, index) => ({
          source: {
            ...pair.source,
            id: pair.source.id ?? `preview-source-${pair.id ?? index}`,
          } as DragItem,
          target: {
            ...pair.target,
            id: pair.target.id ?? `preview-target-${pair.id ?? index}`,
          } as DragItem,
        }));
        setActivity(loaded);
        setSources(shuffle(normalized.map((pair) => pair.source)));
        setTargets(shuffle(normalized.map((pair) => pair.target)));
        if (canParticipateInRanking) void loadRanking(loaded.slug);
      } catch (loadError: unknown) {
        if (active)
          setError(
            getErrorMessage(
              loadError,
              t("activities.play.wordMatching.loadError"),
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
          "word-matching",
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
            t("activities.play.wordMatching.submitError"),
          ),
        );
      } finally {
        setSubmitting(false);
      }
    },
    [activity, canParticipateInRanking, isTeacherOrAdmin, phase, sessionToken, submitting, t, participant],
  );

  function assign(sourceId: string, targetId: string): void {
    if (phase !== "playing") return;
    setAnswerHistory((history) => [...history, answers]);
    setAnswers((previous) => {
      const next = { ...previous };
      for (const [assignedSourceId, assignedTargetId] of Object.entries(next)) {
        if (assignedSourceId === sourceId || assignedTargetId === targetId)
          delete next[assignedSourceId];
      }
      next[sourceId] = targetId;
      return next;
    });
    setSelectedSourceId("");
  }

  async function start(): Promise<void> {
    if (!activity || starting) return;
    setStarting(true);
    setSubmitError("");
    try {
      const session = canParticipateInRanking
        ? await dragDropActivityService.startWithIdentifiers(activity.slug, "word-matching", participant.payload())
        : null;
      if (
        canParticipateInRanking &&
        (!session?.executionItems || session.versionNumber !== activity.version.versionNumber)
      ) {
        throw new Error(t("activities.play.wordMatching.submitError"));
      }
      if (session?.executionItems) {
        const sourceIds = new Map<string, string>(
          session.executionItems.sources.map((item): [string, string] => [item.key, item.id]),
        );
        const targetIds = new Map<string, string>(
          session.executionItems.targets.map((item): [string, string] => [item.key, item.id]),
        );
        const hasMissingIdentifier =
          sources.some((item) => !sourceIds.has(getDragItemKey(item))) ||
          targets.some((item) => !targetIds.has(getDragItemKey(item)));
        if (
          sourceIds.size !== sources.length ||
          targetIds.size !== targets.length ||
          hasMissingIdentifier
        ) {
          throw new Error(t("activities.play.wordMatching.submitError"));
        }
        setSources((previous) => previous.map((item) => ({
          ...item,
          id: sourceIds.get(getDragItemKey(item)) ?? item.id,
        })));
        setTargets((previous) => previous.map((item) => ({
          ...item,
          id: targetIds.get(getDragItemKey(item)) ?? item.id,
        })));
      }
      setSessionToken(session?.sessionToken ?? "");
      setAnswers({});
      setAnswerHistory([]);
      setSelectedSourceId("");
      setResult(null);
      setPhase("playing");
    } catch (startFailure: unknown) {
      setSubmitError(getErrorMessage(startFailure, t("activities.play.wordMatching.submitError")));
    } finally {
      setStarting(false);
    }
  }

  return (
    <PublicActivityLayout
      immersive
      title={activity?.version.name ?? t("activities.play.wordMatching.title")}
      description={
        activity?.version.description ??
        t("activities.play.wordMatching.description")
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
              <section className="rounded-2xl border border-orange-200 bg-orange-50/50 p-6 shadow-sm sm:p-8">
                <div className="flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                  <Play size={24} aria-hidden="true" />
                </div>
                <h2 className="mt-4 text-xl font-bold text-dark">
                  {t("activities.play.wordMatching.readyTitle")}
                </h2>
                <p className="mt-2 text-base leading-7 text-muted">
                  {t("activities.play.wordMatching.instructions")}
                </p>
                <div className="mt-5 grid gap-3 rounded-xl bg-background p-4 sm:grid-cols-2">
                  <div>
                    <p className="text-sm text-muted">
                      {t("activities.play.wordMatching.pairs")}
                    </p>
                    <p className="mt-1 font-semibold text-dark">
                      {sources.length}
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
                  {rankingLoading ? (
                    <p role="status" className="mt-4 text-sm text-muted">
                      {t("play.loadingRanking")}
                    </p>
                  ) : (
                    <RankingList ranking={ranking} />
                  )}
                </section>
              )}
            </div>
          )}
          {phase === "playing" && (
            <div className="space-y-5">              
              <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(260px,0.34fr)]">
                <section className="min-w-0 rounded-2xl border border-border bg-surface p-4 sm:p-6">                  
                  <div className={`grid gap-3 ${sources.length >= 12 ? "sm:grid-cols-3 xl:grid-cols-6" : "sm:grid-cols-2 xl:grid-cols-3"}`}>
                    {targets.map((target) => {
                      const targetId = target.id ?? "";
                      const assignedEntry = Object.entries(answers).find(
                        ([, assignedTarget]) => assignedTarget === targetId,
                      );
                      const assignedSource = assignedEntry
                        ? sources.find(
                            (source) => source.id === assignedEntry[0],
                          )
                        : undefined;
                      return (
                        <button
                          key={targetId}
                          type="button"
                          onDragOver={(event) => event.preventDefault()}
                          onDrop={(event) => {
                            event.preventDefault();
                            const sourceId =
                              draggedSourceId || selectedSourceId;
                            if (sourceId) assign(sourceId, targetId);
                            setDraggedSourceId("");
                          }}
                          onClick={() => {
                            const sourceId = selectedSourceId;
                            if (sourceId) assign(sourceId, targetId);
                            else if (assignedEntry) {
                              setAnswerHistory((history) => [...history, answers]);
                              setAnswers((previous) => {
                                const next = { ...previous };
                                delete next[assignedEntry[0]];
                                return next;
                              });
                            }
                          }}
                          aria-label={t(
                            "activities.play.wordMatching.targetLabel",
                            {
                              target:
                                target.type === "text"
                                  ? target.value
                                  : target.altText ||
                                    t("activities.play.wordMatching.image"),
                              status: assignedSource
                                ? t("activities.play.wordMatching.filled")
                                : t("activities.play.wordMatching.empty"),
                            },
                          )}
                          className={`flex min-h-28 flex-col justify-between gap-3 rounded-xl border p-3 text-left transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring ${selectedSourceId ? "border-orange-400 bg-orange-100 hover:bg-orange-200" : target.type === "text" ? "border-sky-300 bg-linear-to-br from-cyan-100 via-sky-100 to-indigo-100 shadow-sm hover:border-indigo-400 hover:from-cyan-200 hover:via-sky-200 hover:to-indigo-200" : "border-border bg-surface"}`}
                        >
                          <span className="w-full">
                            <ItemView item={target} />
                          </span>
                          <span className="w-full border-t border-dashed border-border pt-2 text-xs text-muted">
                            {assignedSource ? (
                              <span className="block min-h-14 rounded-xl border border-amber-300 bg-linear-to-br from-amber-100 via-orange-100 to-rose-100 p-3 shadow-sm">
                                <ItemView item={assignedSource} />
                              </span>
                            ) : (
                              t("activities.play.wordMatching.dropHere")
                            )}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </section>
                <aside className="min-w-0 rounded-2xl border border-border bg-surface p-4 sm:p-5 lg:sticky lg:top-4">
                  <div className="mt-3 flex items-center justify-between gap-3">
                    <p className="text-sm text-muted">
                      {t("activities.play.wordMatching.wordBankHint")}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        const previous = answerHistory.at(-1);
                        if (!previous) return;
                        setAnswers(previous);
                        setAnswerHistory((history) => history.slice(0, -1));
                        setSelectedSourceId("");
                        setDraggedSourceId("");
                      }}
                      disabled={answerHistory.length === 0}
                      className="inline-flex min-h-9 shrink-0 items-center gap-2 rounded-lg border border-border px-3 text-sm font-semibold text-dark hover:bg-background disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
                    >
                      <Undo2 size={16} aria-hidden="true" />
                      {t("activities.play.wordMatching.undo")}
                    </button>
                  </div>
                  <div className={`mt-4 grid grid-cols-1 gap-3 ${sources.length >= 12 ? "sm:grid-cols-2" : ""}`}>
                    {sources
                      .filter((source) => !assignedSources.has(source.id ?? ""))
                      .map((source) => {
                        const sourceId = source.id ?? "";
                        const selected = selectedSourceId === sourceId;
                        return (
                          <button
                            key={sourceId}
                            type="button"
                            draggable
                            onDragStart={() => setDraggedSourceId(sourceId)}
                            onClick={() =>
                              setSelectedSourceId(selected ? "" : sourceId)
                            }
                            aria-pressed={selected}
                            className={`min-h-14 rounded-xl border p-3 text-left transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring ${selected ? "border-orange-500 bg-orange-200 ring-2 ring-orange-300/60" : source.type === "text" ? "border-amber-300 bg-linear-to-br from-amber-100 via-orange-100 to-rose-100 shadow-sm hover:border-orange-400 hover:from-amber-200 hover:via-orange-200 hover:to-rose-200" : "border-orange-200 bg-white hover:border-orange-400"}`}
                          >
                            <ItemView item={source} />
                          </button>
                        );
                      })}
                  </div>
                  <button
                    type="button"
                    onClick={() => void finishActivity(answers)}
                    disabled={submitting}
                    className="mt-5 inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
                    style={{ color: "var(--primary-foreground)" }}
                  >
                    {submitting
                      ? t("play.correcting")
                      : t("play.finishAndCorrect")}
                  </button>
                </aside>
              </div>
            </div>
          )}
          {phase === "finished" && (
            <section className="rounded-2xl border border-emerald-200 bg-emerald-50/40 p-5 shadow-sm sm:p-7">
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
                    {t("activities.play.wordMatching.correctCount", {
                      correct: correctPreviewCount,
                      total: result.attempt.totalItems,
                    })}
                  </p>
                  <div className="mt-6 space-y-3">
                    <h3 className="text-base font-bold text-dark sm:text-lg">
                      {t("activities.play.wordMatching.corrections")}
                    </h3>
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                    {result.attempt.corrections.map((correction) => {
                      const source = sources.find(
                        (item) => item.id === correction.itemId,
                      );
                      const expectedTarget = targets.find(
                        (item) => item.id === correction.expectedId,
                      );
                      const selectedTarget = correction.selectedId
                        ? targets.find(
                            (item) => item.id === correction.selectedId,
                          )
                        : undefined;
                      return (
                        <div
                          key={correction.itemId}
                          className="flex min-w-0 flex-col gap-3 rounded-xl border border-border bg-surface p-4 sm:p-5"
                        >
                          <div className="min-w-0">
                            <p className="mb-2 text-sm font-semibold text-muted">
                              {t("activities.play.wordMatching.word")}
                            </p>
                            {source ? (
                              <ItemView item={source} compact />
                            ) : (
                              <span className="text-sm text-muted">
                                {t("activities.play.wordMatching.item")}
                              </span>
                            )}
                          </div>
                          <span
                            className={`self-start rounded-full px-3 py-1 text-sm font-bold ${correction.isCorrect ? "bg-emerald-100 text-emerald-800" : "bg-red-100 text-red-800"}`}
                          >
                            {correction.isCorrect
                              ? t("play.correct")
                              : t("play.incorrect")}
                          </span>
                          <div className="min-w-0 rounded-lg bg-background p-3">
                            <p className="mb-2 text-sm font-semibold text-muted">
                              {correction.isCorrect
                                ? t("activities.play.wordMatching.match")
                                : t(
                                    "activities.play.wordMatching.yourAnswerAndCorrect",
                                  )}
                            </p>
                            {selectedTarget ? (
                              <ItemView item={selectedTarget} compact />
                            ) : (
                              <span className="text-sm text-muted">
                                {t("play.unanswered")}
                              </span>
                            )}
                            {!correction.isCorrect && expectedTarget && (
                              <div className="mt-2 rounded-lg bg-emerald-50 p-2">
                                <p className="mb-2 text-sm font-semibold text-emerald-800">
                                  {t("play.correctAnswer")}
                                </p>
                                <ItemView item={expectedTarget} compact />
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                    </div>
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