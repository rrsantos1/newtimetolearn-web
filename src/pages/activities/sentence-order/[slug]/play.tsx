import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/router";
import api from "@/lib/api";
import Link from "next/link";
import axios from "axios";
import { ArrowLeft, CheckCircle2, ChevronLeft, ChevronRight, LoaderCircle, Play, Trophy } from "lucide-react";
import { useAuth } from "@/modules/auth/contexts/AuthContext";
import { useActivityParticipant } from "@/modules/activities/hooks/useActivityParticipant";
import { AnonymousParticipantField } from "@/modules/activities/components/AnonymousParticipantField";

import { PublicActivityLayout } from "@/modules/activities/components/PublicActivityLayout";
import { ConfettiCelebration } from "@/modules/activities/components/ConfettiCelebration";
import { ActivitySoundToggle } from "@/modules/activities/components/ActivitySoundToggle";
import { playActivitySound } from "@/modules/users/utils/activitySounds";
import { dragDropActivityService, type DragDropAnswer, type DragDropAttemptResult } from "@/modules/activities/services/dragDropActivityService";
import { getPublicActivityExecutionService } from "@/modules/activities/services/getPublicActivityExecutionService";
import { useTranslation } from "@/hooks/useTranslation";
import { confirmActivityRanking } from "@/modules/activities/utils/confirmActivityRanking";

interface Word { id: string; text: string }
interface Sentence { id: string; words: Word[] }
interface ActivityData { slug: string; type: string; version: { versionNumber: number; name: string; description: string | null; content: { sentences: Sentence[] } } }
type Phase = "ready" | "playing" | "finished";
function shuffle<T extends { id: string }>(items: T[]): T[] {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const target = Math.floor(Math.random() * (index + 1));
    [result[index], result[target]] = [result[target]!, result[index]!];
  }
  if (result.length > 1 && result.every((word, index) => word.id === items[index]?.id)) {
    result.push(result.shift()!);
  }
  return result;
}
function moveItem(items: Word[], from: number, to: number): Word[] {
  if (to < 0 || to >= items.length || from === to) return items;
  const next = [...items];
  const [moved] = next.splice(from, 1);
  if (!moved) return items;
  next.splice(to, 0, moved);
  return next;
}
function getError(error: unknown, fallback: string): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as { error?: { message?: string }; message?: string } | undefined;
    return data?.error?.message ?? data?.message ?? fallback;
  }
  return fallback;
}
export default function SentenceOrderPlayPage() {
  const router = useRouter();
  const { t } = useTranslation();
  const { user } = useAuth();
  const participant = useActivityParticipant(user?.name);
  const slug = typeof router.query.slug === "string" ? router.query.slug : "";
  const canParticipateInRanking = !user || user.roles.some((role) => ["STUDENT", "TEACHER", "ADMIN"].includes(role));
  const isTeacherOrAdmin = user?.roles.some((role) => role === "TEACHER" || role === "ADMIN") ?? false;
  const backHref = !user ? "/" : user.roles.includes("TEACHER") ? "/teacher" : user.roles.includes("ADMIN") ? "/admin" : "/student/activities";
  const [activity, setActivity] = useState<ActivityData | null>(null);
  const [phase, setPhase] = useState<Phase>("ready");
  const [sentenceIndex, setSentenceIndex] = useState(0);
  const [availableWords, setAvailableWords] = useState<Word[]>([]);
  const [orderedWords, setOrderedWords] = useState<Word[]>([]);
  const [completedAnswers, setCompletedAnswers] = useState<DragDropAnswer[]>([]);
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [draggedWordId, setDraggedWordId] = useState<string | null>(null);
  const [sessionToken, setSessionToken] = useState("");
  const [starting, setStarting] = useState(false);
  const [result, setResult] = useState<DragDropAttemptResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [submitError, setSubmitError] = useState("");
  const [ranking, setRanking] = useState<Awaited<ReturnType<typeof dragDropActivityService.getRanking>>>([]);
  const [rankingLoading, setRankingLoading] = useState(false);
  const [rankingError, setRankingError] = useState("");

  const sentences = useMemo(() => activity?.version.content.sentences ?? [], [activity]);
  const currentSentence = sentences[sentenceIndex];
  const totalWords = useMemo(() => sentences.reduce((total, sentence) => total + sentence.words.length, 0), [sentences]);
  const currentCorrect = currentSentence ? orderedWords.filter((word, index) => currentSentence.words[index]?.id === word.id).length : 0;
  const isSentenceComplete = Boolean(
    currentSentence &&
    availableWords.length === 0 &&
    orderedWords.length === currentSentence.words.length,
  );
  const finalCorrectCount = completedAnswers.reduce((total, answer) => {
    const separator = answer.itemId.lastIndexOf(":");
    const sentence = sentences.find((item) => item.id === answer.itemId.slice(0, separator));
    const position = Number(answer.itemId.slice(separator + 1));
    return total + (sentence?.words[position]?.id === answer.selectedId ? 1 : 0);
  }, 0);
  const previewPoints = (completedAnswers.length === 0 ? 0 : Math.round((finalCorrectCount / completedAnswers.length) * 800));
  const wordColors = [
    "border-amber-300 bg-amber-50 text-amber-950 hover:bg-amber-100",
    "border-sky-300 bg-sky-50 text-sky-950 hover:bg-sky-100",
    "border-violet-300 bg-violet-50 text-violet-950 hover:bg-violet-100",
    "border-emerald-300 bg-emerald-50 text-emerald-950 hover:bg-emerald-100",
    "border-rose-300 bg-rose-50 text-rose-950 hover:bg-rose-100",
    "border-orange-300 bg-orange-50 text-orange-950 hover:bg-orange-100",
  ];

  const loadRanking = useCallback(async (activitySlug: string): Promise<void> => {
    setRankingLoading(true);
    setRankingError("");
    try {
      setRanking(await dragDropActivityService.getRanking(activitySlug, "sentence-order"));
    } catch (rankingFailure: unknown) {
      setRankingError(getError(rankingFailure, t("activities.play.sentenceOrder.loadError")));
    } finally {
      setRankingLoading(false);
    }
  }, [t]);

  useEffect(() => {
    if (!router.isReady || !slug) return;
    let active = true;
    void (async () => {
      try {
        const loaded = user
          ? (await api.get<{ success: true; data: ActivityData }>(`/activities/${encodeURIComponent(slug)}`)).data.data
          : await getPublicActivityExecutionService.execute<ActivityData>(slug);
        if (!active) return;
        if (loaded.type !== "sentence_order") throw new Error(t("activities.play.sentenceOrder.typeError"));
        setActivity(loaded);
        if (canParticipateInRanking) void loadRanking(loaded.slug);
        setAvailableWords(shuffle(loaded.version.content.sentences[0]?.words ?? []));
        setOrderedWords([]);
      } catch (loadError: unknown) {
        if (active) setError(getError(loadError, t("activities.play.sentenceOrder.loadError")));
      } finally { if (active) setLoading(false); }
    })();
    return () => { active = false; };
  }, [router.isReady, slug, user, t, canParticipateInRanking, loadRanking]);

  async function start(): Promise<void> {
    if (!activity || starting) return;
    setStarting(true);
    setSubmitError("");
    try {
      const session = canParticipateInRanking
        ? await dragDropActivityService.startWithIdentifiers(activity.slug, "sentence-order", participant.payload())
        : null;
      if (canParticipateInRanking && session?.versionNumber !== activity.version.versionNumber) {
        throw new Error(t("activities.play.sentenceOrder.submitError"));
      }
      setSessionToken(session?.sessionToken ?? "");
      setSentenceIndex(0);
      setCompletedAnswers([]);
      setAvailableWords(shuffle(activity.version.content.sentences[0]?.words ?? []));
      setOrderedWords([]);
      setDraggedIndex(null);
      setDraggedWordId(null);
      setResult(null);
      setPhase("playing");
    } catch (startFailure: unknown) {
      setSubmitError(getError(startFailure, t("activities.play.sentenceOrder.submitError")));
    } finally {
      setStarting(false);
    }
  }
  function currentAnswers(): DragDropAnswer[] {
    if (!currentSentence) return [];
    return orderedWords.map((word, position) => ({ itemId: `${currentSentence.id}:${position}`, selectedId: word.id }));
  }
  async function advance(): Promise<void> {
    if (!currentSentence || submitting) return;
    const nextAnswers = [...completedAnswers, ...currentAnswers()];
    if (sentenceIndex < sentences.length - 1) {
      setCompletedAnswers(nextAnswers);
      const nextIndex = sentenceIndex + 1;
      setSentenceIndex(nextIndex);
      setAvailableWords(shuffle(sentences[nextIndex]?.words ?? []));
      setOrderedWords([]);
      setDraggedIndex(null);
      setDraggedWordId(null);
      if (currentCorrect === currentSentence.words.length) playActivitySound("success");
      else playActivitySound("error");
      return;
    }
    setCompletedAnswers(nextAnswers);
    setPhase("finished");
    if (!canParticipateInRanking || !activity) {
      if (previewPoints === 800) playActivitySound("applause");
      return;
    }
    const includeInRanking = confirmActivityRanking(isTeacherOrAdmin);
    setSubmitting(true);
    try {
      const submitted = await dragDropActivityService.submit(activity.slug, "sentence-order", nextAnswers, sessionToken, { ...participant.payload(), includeInRanking });
      setResult(submitted);
      if (submitted.attempt.score === 100) playActivitySound("applause");
      else if (submitted.attempt.correctCount > 0) playActivitySound("success");
      else playActivitySound("error");
    } catch (submitFailure: unknown) {
      setSubmitError(getError(submitFailure, t("activities.play.sentenceOrder.submitError")));
    } finally { setSubmitting(false); }
  }

  return <PublicActivityLayout immersive title={activity?.version.name ?? t("activities.play.sentenceOrder.title")} description={activity?.version.description ?? t("activities.play.sentenceOrder.description")}
    titleActions={<div className="flex items-center gap-2"><ActivitySoundToggle /><Link href={backHref} className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-border bg-surface px-3 text-sm font-medium text-muted"><ArrowLeft size={16} />{t("activities.play.sentenceOrder.back")}</Link></div>}>
    {loading ? <p role="status" className="rounded-xl bg-surface p-6 text-sm text-muted">{t("activities.play.sentenceOrder.loading")}</p>
    : error ? <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</p>
    : activity ? <div className="mx-auto w-full max-w-screen-2xl space-y-6 px-1 sm:px-2">
      {phase === "ready" && <div className="grid grid-cols-1 gap-5"><section className="rounded-2xl border border-border bg-surface p-6 shadow-sm sm:p-8">
        <div className="flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary"><Play size={24} /></div>
        <h2 className="mt-4 text-xl font-bold text-dark">{t("activities.play.sentenceOrder.readyTitle")}</h2>
        <p className="mt-2 text-base leading-7 text-muted">{t("activities.play.sentenceOrder.instructions")}</p>
        <p className="mt-4 text-sm font-semibold text-dark">{t("activities.play.sentenceOrder.sentenceCount", { sentences: sentences.length, words: totalWords })}</p>
        {!user && <AnonymousParticipantField value={participant.studentName} onChange={participant.setStudentName} />}
                {submitError && <p role="alert" className="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-700">{submitError}</p>}
                <button type="button" disabled={!participant.isNameValid || starting} onClick={() => void start()} className="mt-6 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 font-semibold text-white" style={{ color: "var(--primary-foreground)" }}><Play size={18} />{t("play.start")}</button>
      </section>
      {canParticipateInRanking && <section className="rounded-2xl border border-[#244a7c]/20 bg-[#244a7c]/4 p-6 shadow-sm sm:p-7">
        <div className="flex items-center gap-2"><Trophy size={21} className="text-primary" aria-hidden="true" /><h2 className="text-xl font-bold text-dark">{t("play.rankingRecord")}</h2></div>
        <p className="mt-1 text-base text-muted">{t("activities.play.rankingHint")}</p>
        {rankingLoading ? <div role="status" className="mt-5 flex items-center gap-2 text-sm text-muted"><LoaderCircle size={17} className="animate-spin" aria-hidden="true" />{t("play.loadingRanking")}</div>
        : rankingError ? <div><p role="alert" className="mt-4 text-sm text-amber-800">{rankingError}</p><button type="button" onClick={() => void loadRanking(activity.slug)} className="mt-3 rounded-lg border border-border px-3 py-2 text-sm font-semibold text-dark hover:bg-background">{t("play.retry")}</button></div>
        : ranking.length === 0 ? <p className="mt-3 text-sm text-muted">{t("play.noRanking")}</p>
        : <ol className="mt-3 divide-y divide-border overflow-hidden rounded-xl border border-border">{ranking.map((entry) => <li key={`${entry.position}-${entry.createdAt}`} className="flex items-center justify-between gap-3 px-4 py-3"><div className="flex min-w-0 items-center gap-3"><span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-bold text-dark">{entry.position}</span><p className="truncate text-sm font-semibold text-dark">{entry.studentName}</p></div><span className="shrink-0 font-bold text-dark">{entry.score} pts</span></li>)}</ol>}
      </section>}
      </div>}
      {phase === "playing" && currentSentence && <section className="rounded-3xl border border-sky-200 bg-linear-to-br from-sky-50 via-white to-violet-50 p-6 shadow-md sm:p-10 lg:p-12">
        <div className="flex flex-wrap items-center justify-between gap-3"><span className="rounded-full bg-primary/10 px-3 py-1 text-sm font-semibold text-dark">{t("activities.play.sentenceOrder.sentenceNumber", { current: sentenceIndex + 1, total: sentences.length })}</span></div>
        <h2 className="mt-7 text-xl font-bold text-sky-950 sm:text-2xl">{t("activities.play.sentenceOrder.shuffledWords")}</h2>
        <p className="mt-1 text-base text-slate-600 sm:text-lg">{t("activities.play.sentenceOrder.selectHint")}</p>
        <div
          className="mt-5 flex min-h-36 flex-wrap items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-sky-300 bg-sky-100/70 p-6 sm:min-h-44 sm:gap-4 sm:p-8"
          aria-label={t("activities.play.sentenceOrder.availableLabel")}
        >
          {availableWords.length > 0 ? availableWords.map((word) => (
            <button
              key={word.id}
              type="button"
              draggable
              onDragStart={() => setDraggedWordId(word.id)}
              onDragEnd={() => setDraggedWordId(null)}
              onClick={() => {
                setOrderedWords((current) => [...current, word]);
                setAvailableWords((current) => current.filter((item) => item.id !== word.id));
              }}
              className={`cursor-grab rounded-xl border-2 px-6 py-4 text-lg font-bold shadow-sm transition active:cursor-grabbing sm:px-7 sm:py-5 sm:text-xl ${wordColors[availableWords.findIndex((item) => item.id === word.id) % wordColors.length]}`}
            >
              {word.text}
            </button>
          )) : <p className="text-sm text-muted">{t("activities.play.sentenceOrder.allSelected")}</p>}
        </div>

        <h3 className="mt-8 text-xl font-bold text-violet-950 sm:text-2xl">{t("activities.play.sentenceOrder.yourSentence")}</h3>
        <p className="mt-1 text-base text-slate-600 sm:text-lg">{t("activities.play.sentenceOrder.answerHint")}</p>
        <ol
          className="mt-5 flex min-h-40 flex-wrap items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-violet-300 bg-violet-50/80 p-6 sm:min-h-48 sm:gap-4 sm:p-8"
          aria-label={t("activities.play.sentenceOrder.answerLabel")}
          onDragOver={(event) => event.preventDefault()}
          onDrop={() => {
            if (draggedWordId) {
              const selectedWord = availableWords.find((word) => word.id === draggedWordId);
              if (selectedWord) {
                setOrderedWords((current) => [...current, selectedWord]);
                setAvailableWords((current) => current.filter((word) => word.id !== draggedWordId));
              }
              setDraggedWordId(null);
            }
          }}
        >
          {orderedWords.length > 0 ? orderedWords.map((word, index) => (
            <li
              key={word.id}
              draggable
              onDragStart={() => setDraggedIndex(index)}
              onDragOver={(event) => event.preventDefault()}
              onDrop={(event) => {
                event.stopPropagation();
                if (draggedIndex !== null) {
                  setOrderedWords((current) => moveItem(current, draggedIndex, index));
                } else if (draggedWordId) {
                  const selectedWord = availableWords.find((item) => item.id === draggedWordId);
                  if (selectedWord) {
                    setOrderedWords((current) => [...current.slice(0, index), selectedWord, ...current.slice(index)]);
                    setAvailableWords((current) => current.filter((item) => item.id !== draggedWordId));
                  }
                }
                setDraggedIndex(null);
                setDraggedWordId(null);
              }}
              onDragEnd={() => setDraggedIndex(null)}
              className={`flex items-center gap-1 rounded-xl border-2 p-2 shadow-sm ${isSentenceComplete && currentSentence.words[index]?.id === word.id ? "border-green-400 bg-green-100" : isSentenceComplete ? "border-red-400 bg-red-100" : wordColors[index % wordColors.length]}`}
            >
              <span className="sr-only">{t("activities.play.sentenceOrder.position", { position: index + 1 })} </span>
              <button type="button" onClick={() => setOrderedWords((current) => moveItem(current, index, index - 1))} disabled={index === 0} aria-label={t("activities.play.sentenceOrder.moveLeft", { word: word.text })} className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg bg-white/80 text-slate-700 disabled:cursor-not-allowed disabled:opacity-30"><ChevronLeft size={18} aria-hidden="true" /></button>
              <span className="rounded-lg bg-white/80 px-3 py-3 text-base font-bold sm:px-6 sm:py-4 sm:text-xl">{word.text}</span>
              <button type="button" onClick={() => setOrderedWords((current) => moveItem(current, index, index + 1))} disabled={index === orderedWords.length - 1} aria-label={t("activities.play.sentenceOrder.moveRight", { word: word.text })} className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg bg-white/80 text-slate-700 disabled:cursor-not-allowed disabled:opacity-30"><ChevronRight size={18} aria-hidden="true" /></button>
              <button type="button" onClick={() => {
                setOrderedWords((current) => current.filter((item) => item.id !== word.id));
                setAvailableWords((current) => [...current, word]);
              }} aria-label={t("activities.play.sentenceOrder.removeWord", { word: word.text })} className="inline-flex size-8 items-center justify-center rounded-md text-muted hover:bg-red-50 hover:text-red-600">×</button>
            </li>
          )) : <li className="list-none text-sm text-muted">{t("activities.play.sentenceOrder.dropWords")}</li>}
        </ol>
        <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-sky-200 pt-6">
          {isSentenceComplete && <p className="text-sm text-muted">{t("activities.play.sentenceOrder.correctPositions", { correct: currentCorrect, total: currentSentence.words.length })}</p>}
          <button type="button" onClick={() => void advance()} disabled={submitting || orderedWords.length !== currentSentence.words.length} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-blue-700 px-7 text-base font-bold text-white shadow-md transition hover:bg-blue-800 disabled:opacity-50 sm:min-h-14 sm:text-lg" style={{ color: "var(--primary-foreground)" }}>
            {sentenceIndex === sentences.length - 1 ? t("activities.play.sentenceOrder.finish") : t("activities.play.sentenceOrder.next")}
          </button>
        </div>
      </section>}
      {phase === "finished" && <section className="rounded-2xl border border-border bg-surface p-6 shadow-sm sm:p-8">
        {(canParticipateInRanking ? (result?.attempt.score ?? 0) >= 800 : previewPoints === 100) && <ConfettiCelebration active={true} />}
        <div className="flex size-14 items-center justify-center rounded-2xl bg-primary/10 text-primary"><Trophy size={28} /></div>
        <h2 className="mt-4 text-2xl font-bold text-dark">{t("activities.play.sentenceOrder.completed")}</h2>
        {canParticipateInRanking && result ? <div className="mt-5 grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl bg-background p-4"><p className="text-sm text-muted">{t("activities.play.sentenceOrder.score")}</p><p className="mt-1 text-2xl font-bold text-dark">{result.attempt.score}/1000</p></div>
          <div className="rounded-xl bg-background p-4"><p className="text-sm text-muted">{t("activities.play.sentenceOrder.correctAnswers")}</p><p className="mt-1 text-2xl font-bold text-dark">{result.attempt.correctCount}/{result.attempt.totalItems}</p></div>
          <div className="rounded-xl bg-background p-4"><p className="text-sm text-muted">{t("activities.play.sentenceOrder.sentences")}</p><p className="mt-1 text-2xl font-bold text-dark">{sentences.length}</p></div>
        </div> : <p className="mt-3 text-sm text-muted">{t("activities.play.sentenceOrder.testScore", { score: previewPoints })}</p>}
        {submitting && <p role="status" className="mt-4 text-sm text-muted">{t("activities.play.sentenceOrder.registering")}</p>}
        {submitError && <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{submitError}</p>}
        {result?.ranking.length ? <section className="mt-6"><h3 className="font-semibold text-dark">{t("activities.play.sentenceOrder.ranking")}</h3><ol className="mt-3 space-y-2">{result.ranking.slice(0,5).map(item => <li key={`${item.position}-${item.createdAt}`} className="flex justify-between rounded-lg bg-background p-3 text-sm"><span>{item.position}. {item.studentName}</span><strong>{item.score} pts</strong></li>)}</ol></section> : null}
        <button type="button" onClick={start} className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-5 font-semibold text-white" style={{ color: "var(--primary-foreground)" }}><CheckCircle2 size={17} />{t("activities.play.sentenceOrder.retry")}</button>
      </section>}
    </div> : null}
  </PublicActivityLayout>;
}
