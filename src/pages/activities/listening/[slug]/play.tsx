import { getPublicActivityExecutionService } from "@/modules/activities/services/getPublicActivityExecutionService";
import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { playActivitySound } from "@/modules/users/utils/activitySounds";
import { ConfettiCelebration } from "@/modules/activities/components/ConfettiCelebration";
import { ActivitySoundToggle } from "@/modules/activities/components/ActivitySoundToggle";
import type { ReactNode } from "react";
import { useRouter } from "next/router";
import Link from "next/link";
import axios from "axios";
import { ArrowLeft, CheckCircle2, Headphones, LoaderCircle, Play, Trophy, Undo2, XCircle } from "lucide-react";
import { PublicActivityLayout } from "@/modules/activities/components/PublicActivityLayout";
import { useTranslation } from "@/hooks/useTranslation";
import { confirmActivityRanking } from "@/modules/activities/utils/confirmActivityRanking";
import { useAuth } from "@/modules/auth/contexts/AuthContext";
import { useActivityParticipant } from "@/modules/activities/hooks/useActivityParticipant";
import { AnonymousParticipantField } from "@/modules/activities/components/AnonymousParticipantField";

import { listeningService } from "@/modules/activities/services/listeningService";
import type {
  ListeningAttemptResult,
  ListeningExecutionActivity,
  ListeningExecutionBlank,
  ListeningExecutionPassage,
} from "@/modules/activities/services/listeningService";

type Phase = "ready" | "playing" | "finished";
type Answers = Record<string, string>;

function answerKey(passageId: string, blankId: string): string {
  return JSON.stringify([passageId, blankId]);
}

function shuffle<T>(items: T[]): T[] {
  const values = [...items];
  for (let index = values.length - 1; index > 0; index -= 1) {
    const target = Math.floor(Math.random() * (index + 1));
    [values[index], values[target]] = [values[target]!, values[index]!];
  }
  return values;
}


function getErrorMessage(error: unknown, fallback: string): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as { error?: { message?: string }; message?: string } | undefined;
    return data?.error?.message ?? data?.message ?? fallback;
  }
  return error instanceof Error ? error.message : fallback;
}

function getAudioUrl(passage: ListeningExecutionPassage): string | null {
  if (passage.audio.publicUrl) return passage.audio.publicUrl;
  const baseUrl = process.env.NEXT_PUBLIC_B2_PUBLIC_BASE_URL?.replace(/\/$/, "");
  if (!baseUrl || !passage.audio.storageKey) return null;
  return `${baseUrl}/${passage.audio.storageKey}`;
}

function getBlankChoices(blank: ListeningExecutionBlank): string[] {
  if (!blank.options?.some((option) => option.trim())) return [];
  const source = blank.choices?.length
    ? blank.choices
    : [...(blank.expectedAnswer ? [blank.expectedAnswer] : []), ...blank.options];
  const seen = new Set<string>();

  return source.filter((option) => {
    const normalized = option.trim().toLocaleLowerCase("pt-BR");
    if (!normalized || seen.has(normalized)) return false;
    seen.add(normalized);
    return true;
  });
}

function PassageText({
  passage,
  passageIndex,
  answers,
  onAnswerChange,
  disabled,
  answerMode,
}: Readonly<{
  passage: ListeningExecutionPassage;
  passageIndex: number;
  answers: Answers;
  onAnswerChange: (key: string, value: string) => void;
  disabled: boolean;
  answerMode: "TRADITIONAL" | "WORD_BANK";
}>) {
  const { t } = useTranslation();
  const [selectedWord, setSelectedWord] = useState("");
  const [undoHistory, setUndoHistory] = useState<Array<{ key: string; previousValue: string }>>([]);
  const content: ReactNode[] = [];
  let cursor = 0;
  const changeAnswer = (key: string, value: string): void => {
    if (disabled) return;
    setUndoHistory((history) => [...history, { key, previousValue: answers[key] ?? "" }]);
    onAnswerChange(key, value);
    setSelectedWord("");
  };
  const assignWord = (blank: ListeningExecutionBlank, value: string): void => {
    changeAnswer(answerKey(passage.id, blank.id), value);
  };
  const undoLastAction = (): void => {
    if (disabled || undoHistory.length === 0) return;
    const lastAction = undoHistory[undoHistory.length - 1];
    if (!lastAction) return;
    onAnswerChange(lastAction.key, lastAction.previousValue);
    setUndoHistory((history) => history.slice(0, -1));
    setSelectedWord("");
  };

  passage.blanks.forEach((blank: ListeningExecutionBlank, blankIndex: number) => {
    if (blank.startOffset < cursor || blank.endOffset > passage.text.length) return;
    content.push(
      <Fragment key={`text-${blank.id}`}>
        <span className="whitespace-pre-wrap">{passage.text.slice(cursor, blank.startOffset)}</span>
        {answerMode === "WORD_BANK" ? (
          <button
            type="button"
            aria-label={`Lacuna ${blankIndex + 1}: ${answers[answerKey(passage.id, blank.id)] || "vazia"}`}
            onClick={() => {
              const key = answerKey(passage.id, blank.id);
              const currentAnswer = answers[key] ?? "";
              if (selectedWord) assignWord(blank, selectedWord);
              else if (currentAnswer) changeAnswer(key, "");
            }}
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => { event.preventDefault(); assignWord(blank, event.dataTransfer.getData("text/plain")); }}
            disabled={disabled}
            className="mx-1 inline-flex min-h-10 min-w-24 max-w-full items-center justify-center rounded-lg border border-amber-300 bg-linear-to-br from-amber-100 via-orange-100 to-rose-100 px-3 text-center text-sm font-semibold text-dark shadow-sm outline-none focus-visible:ring-2 focus-visible:ring-focus-ring disabled:opacity-80"
          >
            {answers[answerKey(passage.id, blank.id)] || "________"}
          </button>
        ) : getBlankChoices(blank).length > 0 ? (
          <select
            aria-label={t("activities.play.listening.blankLabel", { index: blankIndex + 1, title: passage.title || passageIndex + 1 })}
            value={answers[answerKey(passage.id, blank.id)] ?? ""}
            onChange={(event) => onAnswerChange(answerKey(passage.id, blank.id), event.target.value)}
            disabled={disabled}
            className="mx-1 inline-block min-h-10 max-w-full rounded-lg border border-primary/50 bg-background px-2 text-center text-base font-medium text-dark outline-none focus-visible:ring-2 focus-visible:ring-focus-ring disabled:opacity-80"
          >
            <option value=""></option>
            {getBlankChoices(blank).sort((first, second) => first.localeCompare(second, "pt-BR")).map((option) => <option key={option} value={option}>{option}</option>)}
          </select>
        ) : (
          <input
            aria-label={t("activities.play.listening.blankLabel", { index: blankIndex + 1, title: passage.title || passageIndex + 1 })}
            autoComplete="off"
            spellCheck={false}
            value={answers[answerKey(passage.id, blank.id)] ?? ""}
            onChange={(event) => onAnswerChange(answerKey(passage.id, blank.id), event.target.value)}
            disabled={disabled}
            className="mx-1 inline-block min-h-10 w-28 max-w-full rounded-lg border border-primary/50 bg-background px-2 text-center text-base font-medium text-dark outline-none focus-visible:ring-2 focus-visible:ring-focus-ring disabled:opacity-80 sm:w-36"
          />
        )}
      </Fragment>,
    );
    cursor = blank.endOffset;
  });

  content.push(
    <span key="text-tail" className="whitespace-pre-wrap">
      {passage.text.slice(cursor)}
    </span>,
  );

  const assignedWordCounts = passage.blanks.reduce((counts, blank) => {
    const value = (answers[answerKey(passage.id, blank.id)] ?? "").trim().toLocaleLowerCase("pt-BR");
    if (value) counts.set(value, (counts.get(value) ?? 0) + 1);
    return counts;
  }, new Map<string, number>());
  const wordBank = passage.wordBank ?? passage.blanks
    .map((blank) => blank.expectedAnswer)
    .filter((word): word is string => typeof word === "string" && word.trim().length > 0);

  return (
    <div className={answerMode === "WORD_BANK" ? "grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(260px,0.34fr)]" : "space-y-4"}>
      <article className="min-w-0 rounded-xl border border-emerald-200 bg-white p-4 sm:p-5">
        <p className="text-base leading-10 text-dark sm:text-lg">{content}</p>
      </article>
      {answerMode === "WORD_BANK" && (
        <aside className="min-w-0 rounded-2xl border border-border bg-surface p-4 sm:p-5 lg:sticky lg:top-4">
          <h3 className="text-sm font-semibold text-dark">{t("activities.play.fillInBlanks.wordBank")}</h3>
          <p className="mt-1 text-sm text-muted">{t("activities.play.fillInBlanks.dragInstructions")}</p>
          <button type="button" onClick={undoLastAction} disabled={disabled || undoHistory.length === 0}
            className="mt-3 inline-flex min-h-9 items-center gap-2 rounded-lg border border-border bg-background px-3 py-2 text-sm font-semibold text-dark transition hover:bg-muted/20 disabled:cursor-not-allowed disabled:opacity-40">
            <Undo2 size={16} aria-hidden="true" />{t("play.undo")}
          </button>
          <div className="mt-4 grid grid-cols-2 gap-3">
            {wordBank.map((word, wordIndex) => {
              const normalizedWord = word.toLocaleLowerCase("pt-BR");
              const used = (assignedWordCounts.get(normalizedWord) ?? 0) >= wordBank.filter((item) => item.toLocaleLowerCase("pt-BR") === normalizedWord).length;
              const selected = selectedWord === word;
              return (
                <button
                  key={`${word}-${wordIndex}`}
                  type="button"
                  draggable={!disabled && !used}
                  onDragStart={(event) => event.dataTransfer.setData("text/plain", word)}
                  onClick={() => setSelectedWord((current) => current === word ? "" : word)}
                  disabled={disabled || used}
                  aria-pressed={selected}
                  className={`min-h-14 min-w-0 break-words rounded-xl border p-3 text-left text-sm font-medium transition outline-none focus-visible:ring-2 focus-visible:ring-focus-ring disabled:cursor-not-allowed disabled:opacity-50 ${used ? "border-border bg-background text-muted" : selected ? "border-orange-500 bg-orange-200 text-dark ring-2 ring-orange-300/60" : "border-amber-300 bg-linear-to-br from-amber-100 via-orange-100 to-rose-100 text-dark shadow-sm hover:border-orange-400 hover:from-amber-200 hover:via-orange-200 hover:to-rose-200"}`}
                >
                  {word}
                </button>
              );
            })}
          </div>
        </aside>
      )}
    </div>
  );
}

function RankingList({ ranking }: Readonly<{ ranking: ListeningAttemptResult["ranking"] }>) {
  const { t } = useTranslation();
  if (ranking.length === 0) {
    return <p className="mt-3 text-sm text-muted">{t("play.noRanking")}</p>;
  }

  return (
    <ol className="mt-3 divide-y divide-border overflow-hidden rounded-xl border border-border">
      {ranking.map((entry) => (
        <li key={`${entry.position}-${entry.createdAt}`} className="flex items-center justify-between gap-3 px-4 py-3">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-bold text-dark">{entry.position}</span>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-dark">{entry.studentName}</p>
              
            </div>
          </div>
          <span className="shrink-0 font-bold text-dark">{entry.score} pts</span>
        </li>
      ))}
    </ol>
  );
}

export default function PlayListeningPage() {
  const { t } = useTranslation();
  const router = useRouter();
  const { user } = useAuth();
  const participant = useActivityParticipant(user?.name);
  const canParticipateInRanking = !user || user.roles.some((role) => ["STUDENT", "TEACHER", "ADMIN"].includes(role));
  const isTeacherOrAdmin = user?.roles.some((role) => role === "TEACHER" || role === "ADMIN") ?? false;
  const backHref = !user ? "/" : user.roles.includes("TEACHER") ? "/teacher" : user.roles.includes("ADMIN") ? "/admin" : "/student/activities";
  const backLabel = !user ? t("play.home") : t("play.back");
  const slug = typeof router.query.slug === "string" ? router.query.slug : "";
  const [activity, setActivity] = useState<ListeningExecutionActivity | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [phase, setPhase] = useState<Phase>("ready");
  const [answers, setAnswers] = useState<Answers>({});
  const [result, setResult] = useState<ListeningAttemptResult | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [includeInRanking, setIncludeInRanking] = useState(true);
  const [submitError, setSubmitError] = useState("");
  const [sessionToken, setSessionToken] = useState("");
  const [previewNotice, setPreviewNotice] = useState("");
  const [ranking, setRanking] = useState<ListeningAttemptResult["ranking"]>([]);
  const [rankingLoading, setRankingLoading] = useState(false);
  const [rankingError, setRankingError] = useState("");
  const submittedRef = useRef(false);

  const passages = useMemo(
    () => activity?.version.content.passages ?? [],
    [activity],
  );
  const totalBlanks = useMemo(
    () => passages.reduce((total, passage) => total + passage.blanks.length, 0),
    [passages],
  );
  const answeredCount = useMemo(
    () => passages.reduce(
      (total, passage) => total + passage.blanks.filter((blank) => (answers[answerKey(passage.id, blank.id)] ?? "").trim().length > 0).length,
      0,
    ),
    [answers, passages],
  );

  const loadRanking = useCallback(async (activitySlug: string): Promise<void> => {
    setRankingLoading(true);
    setRankingError("");
    try {
      setRanking(await listeningService.getRanking(activitySlug));
    } catch (rankingFailure: unknown) {
      setRankingError(getErrorMessage(rankingFailure, t("activities.play.listening.loadError")));
    } finally {
      setRankingLoading(false);
    }
  }, [t]);

  useEffect(() => {
    if (!router.isReady) return;
    let cancelled = false;

    async function loadActivity(): Promise<void> {
      try {
        if (!slug) throw new Error(t("activities.play.listening.identifyError"));
        const loaded = user
          ? await listeningService.getExecution(slug)
          : await getPublicActivityExecutionService.execute<ListeningExecutionActivity>(slug);
        if (cancelled) return;
        if (loaded.type !== "listening") throw new Error(t("activities.play.listening.typeError"));
        if (loaded.version.content.passages.length === 0) throw new Error(t("activities.play.listening.noPassages"));
        if (loaded.version.content.passages.some((passage) => passage.audio.status !== "READY" || !passage.audio.storageKey || passage.blanks.length === 0)) {
          throw new Error(t("activities.play.listening.notReady"));
        }
        const shuffledActivity: ListeningExecutionActivity = {
          ...loaded,
          version: {
            ...loaded.version,
            content: {
              ...loaded.version.content,
              passages: loaded.version.content.passages.map((passage) => ({
                ...passage,
                wordBank: shuffle(passage.wordBank ?? passage.blanks
                  .map((blank) => blank.expectedAnswer)
                  .filter((word): word is string => typeof word === "string" && word.trim().length > 0)),
              })),
            },
          },
        };
        setActivity(shuffledActivity);
        if (canParticipateInRanking) void loadRanking(loaded.slug);
      } catch (caught: unknown) {
        if (!cancelled) setLoadError(getErrorMessage(caught, t("activities.play.listening.loadError")));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void loadActivity();
    return () => {
      cancelled = true;
    };
  }, [router.isReady, slug, user, t, canParticipateInRanking, loadRanking]);

  const finishAttempt = useCallback(async (retry = false): Promise<void> => {
    if ((phase !== "playing" && !(retry && phase === "finished")) || submittedRef.current || !activity) return;
    const shouldIncludeInRanking = confirmActivityRanking(isTeacherOrAdmin);
    setIncludeInRanking(shouldIncludeInRanking);
        submittedRef.current = true;
    setPhase("finished");
    setSubmitting(canParticipateInRanking);
    setSubmitError("");

    if (!canParticipateInRanking) {
      setSubmitting(false);
      setPreviewNotice(t("activities.play.listening.previewNotice"));
      return;
    }

    const submittedAnswers = passages.flatMap((passage) =>
      passage.blanks.map((blank) => ({
        passageId: passage.id,
        blankId: blank.id,
        answer: answers[answerKey(passage.id, blank.id)] ?? "",
      })),
    );

    try {
      if (!sessionToken) throw new Error(t("activities.play.listening.submitError"));
      const attemptResult = await listeningService.finishSession(
        activity.slug,
        sessionToken,
        submittedAnswers,
        user ? undefined : participant.participantId,
        shouldIncludeInRanking,
      );
      setResult(attemptResult);
      if (attemptResult.attempt.totalBlanks > 0 && attemptResult.attempt.correctBlanks === attemptResult.attempt.totalBlanks) {
        playActivitySound("applause");
      } else if (attemptResult.attempt.correctBlanks > 0) {
        playActivitySound("success");
      } else {
        playActivitySound("error");
      }
    } catch (caught: unknown) {
      setSubmitError(getErrorMessage(caught, t("activities.play.listening.submitError")));
      submittedRef.current = false;
    } finally {
      setSubmitting(false);
    }
  }, [activity, answers, canParticipateInRanking, passages, phase, participant.participantId, sessionToken, t, user]);



  async function startActivity(): Promise<void> {
    submittedRef.current = false;
    setAnswers({});
    setResult(null);
    setSubmitError("");
    setPreviewNotice("");
    setSessionToken("");
    setSubmitting(canParticipateInRanking);

    try {
      if (canParticipateInRanking) {
        const session = await listeningService.startSession(
          slug,
          user ? {} : participant.payload(),
        );
        if (session.versionNumber !== activity?.version.versionNumber) {
          throw new Error(t("activities.play.listening.submitError"));
        }
        setSessionToken(session.sessionToken);
      }
      setPhase("playing");
    } catch (caught: unknown) {
      setSubmitError(getErrorMessage(caught, t("activities.play.listening.loadError")));
    } finally {
      setSubmitting(false);
    }
  }

  function updateAnswer(key: string, value: string): void {
    setAnswers((current) => ({ ...current, [key]: value }));
  }

  return (
    <PublicActivityLayout immersive
      title={activity?.version.name ?? "Listening"}
      description={activity?.version.description ?? t("play.readyDescription")}
      titleActions={
        <div className="flex shrink-0 items-center gap-2">
          <ActivitySoundToggle />
          <Link href={backHref} className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-border bg-surface px-3 py-2 text-sm font-medium text-muted hover:text-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring">
            <ArrowLeft size={16} aria-hidden="true" />{backLabel}
          </Link>
        </div>
      }
    >
      <div className="space-y-3">

        {loading ? (
          <div role="status" className="flex min-h-40 items-center justify-center gap-3 rounded-2xl border border-border bg-surface p-6 text-sm text-muted">
            <LoaderCircle className="size-5 animate-spin" aria-hidden="true" />{t("play.loading")}
          </div>
        ) : loadError ? (
          <section role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-800">{loadError}</section>
        ) : activity ? (
          <>
            {phase === "ready" && (
              <div className="grid grid-cols-1 gap-5">
              <section className="rounded-2xl border border-cyan-200 bg-cyan-50/50 p-5 shadow-sm sm:p-8">
                <div className="flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary"><Headphones size={24} aria-hidden="true" /></div>
                <h2 className="mt-4 text-xl font-bold text-dark">{t("play.listenInstructions")}</h2>
                <p className="mt-2 text-base leading-7 text-muted">{activity.version.content.instructions || t("play.readyDescription")}</p>
                <div className="mt-5 grid gap-3 rounded-xl bg-background p-4 sm:grid-cols-3">
                  <div><p className="text-sm text-muted">{t("activities.play.listening.passages")}</p><p className="mt-1 font-semibold text-dark">{passages.length}</p></div>
                  <div><p className="text-sm text-muted">{t("activities.play.listening.blanks")}</p><p className="mt-1 font-semibold text-dark">{totalBlanks}</p></div>
                  
                </div>
                {!user && <AnonymousParticipantField value={participant.studentName} onChange={participant.setStudentName} />}
                <button type="button" disabled={!participant.isNameValid || (!user && !participant.participantId) || submitting} onClick={() => void startActivity()} className="mt-6 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 font-semibold text-white transition hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring" style={{ color: "var(--primary-foreground)" }}>
                  <Play size={18} aria-hidden="true" />{t("play.start")}
                </button>
                {submitError && <p role="alert" className="mt-3 text-sm text-red-700">{submitError}</p>}
                {submitting && <p role="status" className="mt-3 text-sm text-muted">{t("play.correcting")}</p>}
                {!canParticipateInRanking && <p className="mt-3 text-xs text-muted">{t("play.previewOnly")}</p>}
              </section>
              {canParticipateInRanking && (
                <section className="rounded-2xl border border-[#244a7c]/20 bg-[#244a7c]/4 p-6 shadow-sm sm:p-7">
                  <div className="flex items-center gap-2">
                    <Trophy size={21} className="text-primary" aria-hidden="true" />
                    <h2 className="text-xl font-bold text-dark">{t("play.rankingRecord")}</h2>
                  </div>
                  <p className="mt-1 text-base text-muted">{t("activities.play.rankingHint")}</p>
                  {rankingLoading ? (
                    <div role="status" className="mt-5 flex items-center gap-2 text-sm text-muted">
                      <LoaderCircle size={17} className="animate-spin" aria-hidden="true" /> {t("play.loadingRanking")}
                    </div>
                  ) : rankingError ? (
                    <div>
                      <p role="alert" className="mt-4 text-sm text-amber-800">{rankingError}</p>
                      <button type="button" onClick={() => void loadRanking(activity.slug)} className="mt-3 rounded-lg border border-border px-3 py-2 text-sm font-semibold text-dark hover:bg-background">{t("play.retry")}</button>
                    </div>
                  ) : <RankingList ranking={ranking} />}
                </section>
              )}
              </div>
            )}

            {phase === "playing" && (
              <div className="space-y-5">
                <section className="flex items-center justify-between gap-3 rounded-lg border border-border bg-surface px-4 py-2.5">
                  <p className="text-sm font-semibold text-dark">{t("activities.play.listening.progress", { answered: answeredCount, total: totalBlanks })}</p>
                  <div className="h-2 w-24 overflow-hidden rounded-full bg-background sm:w-36" role="progressbar" aria-label={t("activities.play.listening.progressLabel")} aria-valuemin={0} aria-valuemax={totalBlanks} aria-valuenow={answeredCount}>
                    <div className="h-full rounded-full bg-primary transition-all" style={{ width: totalBlanks > 0 ? `${(answeredCount / totalBlanks) * 100}%` : "0%" }} />
                  </div>
                </section>
                {passages.map((passage, passageIndex) => {
                  const audioUrl = getAudioUrl(passage);
                  return (
                    <article key={passage.id} className="space-y-4 rounded-2xl border border-emerald-200 bg-emerald-50/40 p-5 shadow-sm sm:p-7">
                      <div>
                        <h2 className="text-lg font-bold text-dark">{passage.title || t("activities.play.listening.passageTitle", { index: passageIndex + 1 })}</h2>
                        {passage.audio.disclosure && <p className="mt-1 text-xs text-muted">{passage.audio.disclosure}</p>}
                      </div>
                      {audioUrl ? (
                        <audio controls preload="none" src={audioUrl} className="w-full" aria-label={t("activities.play.listening.audioLabel", { title: passage.title || passageIndex + 1 })} />
                      ) : (
                        <p role="alert" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">{t("play.audioUnavailable")}</p>
                      )}
                      <PassageText passage={passage} passageIndex={passageIndex + 1} answers={answers} onAnswerChange={updateAnswer} disabled={false} answerMode={activity.version.content.answerMode ?? "TRADITIONAL"} />
                    </article>
                  );
                })}
                <div className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
                  <p className="text-sm text-muted">{t("play.reviewBeforeSubmit")}</p>
                  <button type="button" onClick={() => void finishAttempt(false)} disabled={submitting} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-white disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring" style={{ color: "var(--primary-foreground)" }}>
                    {submitting && <LoaderCircle size={17} className="animate-spin" aria-hidden="true" />}{t("play.finish")}
                  </button>
                </div>
              </div>
            )}

            {phase === "finished" && (
              <section className="space-y-6 rounded-2xl border border-cyan-200 bg-cyan-50/50 p-5 shadow-sm sm:p-8">
                {submitting ? (
                  <div role="status" className="flex items-center gap-3 text-sm font-medium text-muted"><LoaderCircle size={20} className="animate-spin" aria-hidden="true" />{t("play.correcting")}</div>
                ) : submitError ? (
                  <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
                    <p>{submitError}</p>
                    <button type="button" onClick={() => void finishAttempt(true)} className="mt-3 min-h-10 rounded-lg border border-red-300 px-3 font-semibold hover:bg-red-100">{t("play.submitRetry")}</button>
                  </div>
                ) : (
                  <>
                    <div>
                      <ConfettiCelebration active={canParticipateInRanking && result !== null && result.attempt.totalBlanks > 0 && result.attempt.correctBlanks === result.attempt.totalBlanks} />
                      <p className="text-sm font-semibold uppercase tracking-wide text-primary">{t("play.result")}</p>
                      {result ? (
                        <>
                          <p className="mt-1 text-3xl font-bold text-dark">{result.attempt.score}<span className="text-lg text-muted">/1000 {t("play.scoreSuffix")}</span></p>
                          <p className="mt-2 text-sm text-muted">{t("activities.play.listening.correctAnswers", { correct: result.attempt.correctBlanks, total: result.attempt.totalBlanks })}</p>
                          
                          <p className="mt-3 inline-flex items-center gap-2 rounded-xl bg-emerald-100 px-4 py-3 text-sm font-semibold text-dark"><Trophy size={18} aria-hidden="true" />{result.isInRanking ? t("play.rankingSuccess") : t("play.rankingRecorded")}</p>
                        </>
                      ) : (
                        <p className="mt-2 text-sm text-muted">{previewNotice || t("play.previewFinished")}.</p>
                      )}
                    </div>

                    {result && (
                      <>
                        <div>
                          <div className="flex items-center gap-2"><Trophy size={20} className="text-primary" aria-hidden="true" /><h2 className="text-lg font-bold text-dark">{t("play.ranking")}</h2></div>
                          <RankingList ranking={result.ranking} />
                        </div>
                        <div className="space-y-3">
                          <h2 className="text-lg font-bold text-dark">{t("play.correction")}</h2>
                          {result.review.map((item, index) => (
                            <article key={answerKey(item.passageId, item.blankId)} className="rounded-xl border border-cyan-200 bg-cyan-50/40 p-4">
                              <div className="flex items-start gap-2">
                                {item.isCorrect ? <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-emerald-600" aria-hidden="true" /> : <XCircle className="mt-0.5 size-5 shrink-0 text-red-600" aria-hidden="true" />}
                                <div className="min-w-0">
                                  <p className="text-sm font-semibold text-dark">{t("activities.play.listening.blankResult", { index: index + 1, status: item.isCorrect ? t("activities.play.listening.correct") : t("activities.play.listening.incorrect") })}</p>
                                  <p className="mt-1 text-sm text-muted">{t("play.yourAnswer")}: <span className="font-medium text-dark">{item.answer.trim() || t("play.unanswered")}</span></p>
                                  {!item.isCorrect && <p className="mt-1 text-sm text-emerald-700">{t("play.correctAnswer")}: {item.expectedAnswer}</p>}
                                </div>
                              </div>
                            </article>
                          ))}
                        </div>
                      </>
                    )}
                    <div className="flex flex-col gap-3 sm:flex-row">
                      <button type="button" onClick={() => void startActivity()} className="min-h-11 rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-white hover:bg-primary-hover" style={{ color: "var(--primary-foreground)" }}>{t("play.retry")}</button>
                    </div>
                  </>
                )}
              </section>
            )}
          </>
        ) : null}
      </div>
    </PublicActivityLayout>
  );
}