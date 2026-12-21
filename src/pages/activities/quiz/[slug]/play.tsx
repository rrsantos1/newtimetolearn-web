import { getPublicActivityExecutionService } from "@/modules/activities/services/getPublicActivityExecutionService";
import { useCallback, useEffect, useMemo, useState } from "react";
import { playActivitySound } from "@/modules/users/utils/activitySounds";
import { ConfettiCelebration } from "@/modules/activities/components/ConfettiCelebration";
import { ActivitySoundToggle } from "@/modules/activities/components/ActivitySoundToggle";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/router";
import axios from "axios";
import { ArrowLeft, CheckCircle2, LoaderCircle, Play, Trophy, XCircle } from "lucide-react";
import { useAuth } from "@/modules/auth/contexts/AuthContext";
import { useActivityParticipant } from "@/modules/activities/hooks/useActivityParticipant";
import { AnonymousParticipantField } from "@/modules/activities/components/AnonymousParticipantField";
import { getQuizService, type EditableQuizActivity } from "@/modules/activities/services/getQuizService";
import { submitQuizAttemptService, type QuizAttemptResult } from "@/modules/activities/services/submitQuizAttemptService";
import { getQuizRankingService, type QuizRankingEntry } from "@/modules/activities/services/getQuizRankingService";
import { PublicActivityLayout } from "@/modules/activities/components/PublicActivityLayout";
import { useTranslation } from "@/hooks/useTranslation";
import { confirmActivityRanking } from "@/modules/activities/utils/confirmActivityRanking";

interface QuizImage {
  storageKey: string;
  altText: string;
  publicUrl?: string;
}
interface QuizOption {
  id: string;
  text: string;
}
interface QuizQuestion {
  id: string;
  statement: string;
  images: QuizImage[];
  options: QuizOption[];
  correctOptionId: string;
  explanation: string;
}
type RunMode = "question" | "all";
type Phase = "setup" | "playing" | "finished" | "abandoned";

function shuffleArray<T>(items: T[]): T[] {
  const shuffled = [...items];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const randomIndex = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[randomIndex]] = [shuffled[randomIndex], shuffled[index]];
  }
  return shuffled;
}

function shuffleQuiz(questions: QuizQuestion[]): QuizQuestion[] {
  return shuffleArray(questions).map((question) => ({
    ...question,
    options: shuffleArray(question.options),
  }));
}

function RankingList({ ranking }: Readonly<{ ranking: QuizRankingEntry[] }>) {
  const { t } = useTranslation();
  if (ranking.length === 0) return <p className="mt-3 text-sm text-muted">{t("activities.play.noRanking")}</p>;
  return (
    <ol className="mt-3 divide-y divide-border overflow-hidden rounded-xl border border-border">
      {ranking.map((entry) => (
        <li key={`${entry.position}-${entry.createdAt}`} className="flex items-center justify-between gap-3 px-4 py-3">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-bold text-dark">{entry.position}</span>
            <div className="min-w-0"><p className="truncate text-sm font-semibold text-dark">{entry.studentName}</p></div>
          </div>
          <span className="shrink-0 font-bold text-dark">{entry.score} pts</span>
        </li>
      ))}
    </ol>
  );
}
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function parseImages(value: unknown): QuizImage[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item): QuizImage[] => {
    if (!isRecord(item) || typeof item.storageKey !== "string") return [];
    return [{
      storageKey: item.storageKey,
      altText: typeof item.altText === "string" ? item.altText : "",
      ...(typeof item.publicUrl === "string" ? { publicUrl: item.publicUrl } : {}),
    }];
  });
}
function parseQuestions(value: unknown): QuizQuestion[] | null {
  if (!Array.isArray(value) || value.length === 0) return null;
  const questions = value.flatMap((item): QuizQuestion[] => {
    if (!isRecord(item) || typeof item.id !== "string" || typeof item.statement !== "string" || !Array.isArray(item.options)) return [];
    const options = item.options.flatMap((option): QuizOption[] => {
      if (!isRecord(option) || typeof option.id !== "string") return [];
      return [{
        id: option.id,
        text: typeof option.text === "string" ? option.text : "",
      }];
    });
    if (options.length < 3) return [];
    return [{
      id: item.id,
      statement: item.statement,
      images: parseImages(item.images),
      options,
      correctOptionId: typeof item.correctOptionId === "string" ? item.correctOptionId : "",
      explanation: typeof item.explanation === "string" ? item.explanation : "",
    }];
  });
  return questions.length === value.length ? questions : null;
}
function getErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as { error?: { message?: string }; message?: string } | undefined;
    return data?.error?.message ?? data?.message ?? "Não foi possível carregar o Quiz.";
  }
  return "Não foi possível carregar o Quiz.";
}
function imageUrl(image: QuizImage): string | null {
  if (image.publicUrl) return image.publicUrl;
  const base = process.env.NEXT_PUBLIC_B2_PUBLIC_BASE_URL?.replace(/\/$/, "");
  return base ? `${base}/${image.storageKey}` : null;
}
function ImageList({ images }: Readonly<{ images: QuizImage[] }>) {
  const { t } = useTranslation();
  if (images.length === 0) return null;
  return (
    <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
      {images.map((image, index) => {
        const src = imageUrl(image);
        return src ? (
          <div key={image.storageKey} className="relative aspect-video overflow-hidden rounded-xl border border-border bg-background">
            <Image src={src} alt={image.altText || t("activities.play.quiz.imageAlt", { index: index + 1 })} fill sizes="(max-width: 640px) 100vw, 50vw" className="object-contain" quality={95} />
          </div>
        ) : (
          <p key={image.storageKey} className="rounded-xl bg-background p-3 text-xs text-muted">{t("activities.play.quiz.unavailableImage")}</p>
        );
      })}
    </div>
  );
}

export default function PlayQuizPage() {
  const { t } = useTranslation();
  const router = useRouter();
  const { user } = useAuth();
  const participant = useActivityParticipant(user?.name);
  const canParticipateInRanking = !user || user.roles.some((role) => ["STUDENT", "TEACHER", "ADMIN"].includes(role));
  const isTeacherOrAdmin = user?.roles.some((role) => role === "TEACHER" || role === "ADMIN") ?? false;
  const backHref = !user ? "/" : user.roles.includes("TEACHER") ? "/teacher" : user.roles.includes("ADMIN") ? "/admin" : "/student/activities";
  const backLabel = !user ? t("play.home") : t("play.back");
  const [activity, setActivity] = useState<EditableQuizActivity | null>(null);
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [phase, setPhase] = useState<Phase>("setup");
  const [mode, setMode] = useState<RunMode>("question");
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [currentIndex, setCurrentIndex] = useState(0);
  const [attemptResult, setAttemptResult] = useState<QuizAttemptResult | null>(null);
  const [ranking, setRanking] = useState<QuizRankingEntry[]>([]);
  const [rankingLoading, setRankingLoading] = useState(false);
  const [rankingError, setRankingError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [includeInRanking, setIncludeInRanking] = useState(true);
  const [starting, setStarting] = useState(false);
  const [sessionToken, setSessionToken] = useState("");
  const [submitError, setSubmitError] = useState("");


  const loadRanking = useCallback(async (slug: string): Promise<void> => {
    setRankingLoading(true);
    setRankingError("");
    try { setRanking(await getQuizRankingService.execute(slug)); }
    catch (loadError: unknown) { setRankingError(getErrorMessage(loadError).replace("Não foi possível carregar o Quiz.", t("activities.play.quiz.rankingError"))); }
    finally { setRankingLoading(false); }
  }, [t]);
  const correctCount = useMemo(() => {
    const answerKey = new Map(
      (attemptResult?.correctAnswers ?? []).map((answer) => [answer.questionId, answer.optionId]),
    );
    return questions.filter((question) => {
      const correctOptionId = answerKey.get(question.id) ?? question.correctOptionId;
      return correctOptionId.length > 0 && answers[question.id] === correctOptionId;
    }).length;
  }, [answers, attemptResult, questions]);
  const localScore = questions.length === 0 ? 0 : Math.round((correctCount / questions.length) * 800);

  useEffect(() => {
    if (!router.isReady) return;
    const rawSlug = router.query.slug;
    const slug = Array.isArray(rawSlug) ? rawSlug[0] : rawSlug;
    let cancelled = false;
    async function load(): Promise<void> {
      if (!slug) {
        setError(t("activities.play.quiz.identifyError"));
        setLoading(false);
        return;
      }
      try {
        const result = user
          ? await getQuizService.execute(slug)
          : await getPublicActivityExecutionService.execute<EditableQuizActivity>(slug);
        if (cancelled) return;
        if (result.type !== "quiz") {
          setError(t("activities.play.quiz.typeError"));
          return;
        }
        const parsedQuestions = parseQuestions(result.version.content.questions);
        if (!parsedQuestions) {
          setError(t("activities.play.quiz.questionsError"));
          return;
        }
        setActivity(result);
        setQuestions(shuffleQuiz(parsedQuestions));
        if (canParticipateInRanking) void loadRanking(result.slug);
      } catch (loadError: unknown) {
        if (!cancelled) setError(getErrorMessage(loadError));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => { cancelled = true; };
  }, [router.isReady, router.query.slug, canParticipateInRanking, loadRanking, t, user, participant]);

  const finishQuiz = useCallback(async (finalAnswers: Record<string, string>): Promise<void> => {
    if (!activity || phase !== "playing" || submitting) return;
    const shouldIncludeInRanking = confirmActivityRanking(isTeacherOrAdmin);
    setIncludeInRanking(shouldIncludeInRanking);
    setPhase("finished");
    setSubmitError("");
    if (!canParticipateInRanking) return;
    setSubmitting(true);
    try {
      const submittedAnswers = questions.flatMap((question) => {
        const optionId = finalAnswers[question.id];
        return optionId ? [{ questionId: question.id, optionId }] : [];
      });
      const result = await submitQuizAttemptService.execute(activity.slug, sessionToken, submittedAnswers, { ...participant.payload(), includeInRanking: shouldIncludeInRanking });
      setAttemptResult(result);
      setRanking(result.ranking);
      const correctAnswerMap = new Map(result.correctAnswers.map((answer) => [answer.questionId, answer.optionId]));
      const correctAnswers = questions.filter((question) => finalAnswers[question.id] === correctAnswerMap.get(question.id)).length;
      if (correctAnswers === questions.length && questions.length > 0) {
        playActivitySound("applause");
      } else if (correctAnswers > 0) {
        playActivitySound("success");
      } else {
        playActivitySound("error");
      }
    } catch (submitFailure: unknown) {
      setSubmitError(getErrorMessage(submitFailure).replace("Não foi possível carregar o Quiz.", t("activities.play.quiz.submitError")));
    } finally {
      setSubmitting(false);
    }
  }, [activity, canParticipateInRanking, phase, questions, sessionToken, submitting, t, participant]);

  useEffect(() => {
    const activeQuestion = questions[currentIndex];
    if (phase !== "playing" || mode !== "question" || !activeQuestion || !answers[activeQuestion.id]) return;

    const timeoutId = window.setTimeout(() => {
      if (currentIndex < questions.length - 1) {
        setCurrentIndex((index) => index + 1);
      } else {
        void finishQuiz(answers);
      }
    }, 5000);

    return () => window.clearTimeout(timeoutId);
  }, [answers, currentIndex, finishQuiz, mode, phase, questions]);

  async function retrySubmission(): Promise<void> {
    if (!activity || submitting) return;
    setSubmitting(true);
    setSubmitError("");
    try {
      const submittedAnswers = questions.flatMap((question) => {
        const optionId = answers[question.id];
        return optionId ? [{ questionId: question.id, optionId }] : [];
      });
      const result = await submitQuizAttemptService.execute(activity.slug, sessionToken, submittedAnswers, { ...participant.payload(), includeInRanking });
      setAttemptResult(result);
      setRanking(result.ranking);
      const correctAnswerMap = new Map(result.correctAnswers.map((answer) => [answer.questionId, answer.optionId]));
      const correctAnswers = questions.filter((question) => answers[question.id] === correctAnswerMap.get(question.id)).length;
      if (correctAnswers === questions.length && questions.length > 0) {
        playActivitySound("applause");
      } else if (correctAnswers > 0) {
        playActivitySound("success");
      } else {
        playActivitySound("error");
      }
    } catch (submitFailure: unknown) {
      setSubmitError(getErrorMessage(submitFailure).replace("Não foi possível carregar o Quiz.", t("activities.play.quiz.submitError")));
    } finally {
      setSubmitting(false);
    }
  }

  async function startQuiz(): Promise<void> {
    if (!activity || starting) return;
    setStarting(true);
    setSubmitError("");
    try {
      if (canParticipateInRanking) {
        const session = await submitQuizAttemptService.startSession(activity.slug, participant.payload());
        if (session.versionNumber !== activity.version.versionNumber) {
          throw new Error(t("activities.play.quiz.submitError"));
        }
        setSessionToken(session.sessionToken);
      } else {
        setSessionToken("");
      }
      setAnswers({});
      setCurrentIndex(0);
      setAttemptResult(null);
      setPhase("playing");
    } catch (startFailure: unknown) {
      setSubmitError(getErrorMessage(startFailure).replace("Não foi possível carregar o Quiz.", t("activities.play.quiz.submitError")));
    } finally {
      setStarting(false);
    }
  }
  function chooseAnswer(questionId: string, optionId: string): void {
    if (phase !== "playing" || (mode === "question" && answers[questionId])) return;
    const question = questions.find((item) => item.id === questionId);
    if (question && mode === "question") {
      playActivitySound(question.correctOptionId === optionId ? "applause" : "error");
    } else if (question?.correctOptionId === optionId) {
      playActivitySound("applause");
    }
    setAnswers((previous) => {
      if (mode === "question" && previous[questionId]) return previous;
      return { ...previous, [questionId]: optionId };
    });
  }
  function abandonQuiz(): void {
    if (window.confirm(t("activities.play.abandonQuiz"))) {
      setPhase("abandoned");
    }
  }
  function finishFromButton(): void {
    void finishQuiz(answers);
  }

  const currentQuestion = questions[currentIndex];
  const answeredCount = Object.keys(answers).length;

  return (
    <PublicActivityLayout immersive
      title={activity?.version.name ?? "Quiz"}
      description={activity?.version.description ?? t("activities.play.quizInstruction")}
      titleActions={<div className="flex shrink-0 items-center gap-2"><ActivitySoundToggle /><Link href={backHref} className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-border bg-surface px-3 py-2 text-sm font-medium text-muted hover:text-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"><ArrowLeft size={16} aria-hidden="true" />{backLabel}</Link></div>}
    >

          {loading ? (
            <div role="status" className="flex min-h-48 items-center justify-center gap-3 rounded-2xl border border-border bg-surface p-6 text-sm text-muted">
              <LoaderCircle className="size-6 animate-spin" aria-hidden="true" />{t("activities.play.loading")}
            </div>
          ) : error ? (
            <section role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-6">
              <h1 className="text-lg font-bold text-red-900">{t("activities.play.openError")}</h1>
              <p className="mt-2 text-sm text-red-800">{error}</p>
              <Link href={backHref} className="mt-5 inline-flex min-h-10 items-center gap-2 rounded-lg border border-red-300 px-4 py-2 text-sm font-semibold text-red-900"><ArrowLeft size={16} aria-hidden="true" />{backLabel}</Link>
            </section>
          ) : activity ? (
            <>
              {phase === "setup" && (
                <div className={canParticipateInRanking ? "grid grid-cols-1 gap-5" : ""}>
                <section className="rounded-2xl border border-sky-200 bg-sky-50/50 p-6 shadow-sm sm:p-8">
                  <div className="flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary"><Play size={24} aria-hidden="true" /></div>
                  <h2 className="mt-4 text-xl font-bold text-dark">{t("activities.play.quiz.chooseMode")}</h2>
                  <p className="mt-2 text-sm leading-6 text-muted">{t("activities.play.startQuizMode")}</p>
                  <fieldset className="mt-6 grid gap-3 sm:grid-cols-2">
                    <legend className="mb-3 text-sm font-semibold text-dark">{t("activities.play.mode")}</legend>
                    <label className={`cursor-pointer rounded-xl border p-4 transition ${mode === "question" ? "border-sky-500 bg-sky-100 ring-2 ring-sky-300/60" : "border-sky-200 bg-white hover:border-sky-400"}`}>
                      <input type="radio" name="quiz-mode" value="question" checked={mode === "question"} onChange={() => setMode("question")} className="mr-2 accent-accent" />
                      <span className="font-semibold text-dark">{t("activities.play.quiz.questionModeLabel")}</span>
                      <span className="mt-2 block text-sm leading-5 text-muted">{t("activities.play.questionByQuestionHelp")}</span>
                    </label>
                    <label className={`cursor-pointer rounded-xl border p-4 transition ${mode === "all" ? "border-sky-500 bg-sky-100 ring-2 ring-sky-300/60" : "border-sky-200 bg-white hover:border-sky-400"}`}>
                      <input type="radio" name="quiz-mode" value="all" checked={mode === "all"} onChange={() => setMode("all")} className="mr-2 accent-accent" />
                      <span className="font-semibold text-dark">{t("activities.play.allQuestions")}</span>
                      <span className="mt-2 block text-sm leading-5 text-muted">{t("activities.play.allQuestionsHelp")}</span>
                    </label>
                  </fieldset>
                  <div className="mt-5 grid gap-3 rounded-xl bg-background p-4 text-sm sm:grid-cols-3">
                    <div><p className="text-muted">{t("play.questions")}</p><p className="mt-1 font-semibold text-dark">{questions.length}</p></div>
                                        <div><p className="text-muted">{t("activities.play.requiredAnswers")}</p><p className="mt-1 font-semibold text-dark">{t("activities.play.allBeforeNext")}</p></div>
                  </div>
                  {!user && <AnonymousParticipantField value={participant.studentName} onChange={participant.setStudentName} />}
                  {submitError && <p role="alert" className="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-700">{submitError}</p>}
                  <button type="button" disabled={!participant.isNameValid || starting} onClick={() => void startQuiz()} className="mt-6 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 font-semibold text-white transition hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring" style={{ color: "var(--primary-foreground)" }}>
                    <Play size={18} aria-hidden="true" />{t("play.start")}
                  </button>
                  {!canParticipateInRanking && <p className="mt-3 text-xs text-muted">{t("activities.play.teacherPreview")}</p>}
                </section>
                {canParticipateInRanking && (
                  <section className="rounded-2xl border border-[#244a7c]/20 bg-[#244a7c]/4 p-6 shadow-sm sm:p-7">
                    <div className="flex items-center gap-2"><Trophy size={21} className="text-primary" aria-hidden="true" /><h2 className="text-xl font-bold text-dark">{t("play.rankingCurrent")}</h2></div>
                    <p className="mt-1 text-base text-muted">{t("activities.play.rankingHint")}</p>
                    {rankingLoading ? <div role="status" className="mt-5 flex items-center gap-2 text-sm text-muted"><LoaderCircle size={17} className="animate-spin" aria-hidden="true" />{t("play.loadingRanking")}</div> : rankingError ? <div><p role="alert" className="mt-4 text-sm text-amber-800">{rankingError}</p><button type="button" onClick={() => void loadRanking(activity.slug)} className="mt-3 rounded-lg border border-border px-3 py-2 text-sm font-semibold text-dark hover:bg-background">{t("play.retry")}</button></div> : <RankingList ranking={ranking} /> }
                  </section>
                )}
                </div>
              )}

              {phase === "playing" && (
                <div className="space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface p-4">
                    <p className="text-sm font-semibold text-dark">{mode === "question" ? t("activities.play.quiz.questionProgress", { current: currentIndex + 1, total: questions.length }) : t("activities.play.quiz.answeredProgress", { answered: answeredCount, total: questions.length })}</p>
                    <div className="flex items-center gap-3">
                      
                      <button type="button" onClick={abandonQuiz} className="min-h-9 rounded-lg border border-border px-3 py-2 text-xs font-semibold text-muted hover:border-red-300 hover:text-red-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring">Abandonar Quiz</button>
                    </div>
                  </div>

                  {mode === "question" && currentQuestion ? (
                    <section className="grid h-[calc(100dvh-13rem)] min-h-0 grid-rows-[auto_auto_minmax(0,1fr)] overflow-hidden rounded-2xl border border-emerald-200 bg-emerald-50/40 p-3 shadow-sm sm:p-5">
                      <p className="shrink-0 text-xs font-semibold uppercase tracking-wide text-primary">{t("play.question")} {currentIndex + 1}</p>
                      <h2 className="mt-2 line-clamp-3 shrink-0 whitespace-pre-wrap text-base font-bold leading-6 text-dark sm:text-lg">{currentQuestion.statement}</h2>
                      <div className={`mt-3 h-full min-h-0 ${currentQuestion.images.length > 0 ? "flex flex-col gap-3 lg:flex-row" : "relative"}`}>
                        {currentQuestion.images.length > 0 && (
                          <div className="min-h-0 shrink-0 overflow-hidden lg:w-2/5">
                            <ImageList images={currentQuestion.images} />
                          </div>
                        )}
                        <div
                          className={`grid h-full min-h-0 w-full grid-cols-1 gap-4 sm:gap-5 ${currentQuestion.images.length > 0 ? "flex-1 lg:w-3/5" : "absolute inset-0 sm:grid-cols-2"}`}
                          style={{ gridTemplateRows: `repeat(${currentQuestion.options.length}, minmax(0, 1fr))` }}
                        >
                          {currentQuestion.options.map((option, index) => {
                            const optionFontSize = Math.max(1.2, 2.2 - option.text.length * 0.008);
                            const optionPalette = [
                              "border-sky-300 bg-sky-100 hover:border-sky-400 hover:bg-sky-200",
                              "border-violet-300 bg-violet-100 hover:border-violet-400 hover:bg-violet-200",
                              "border-amber-300 bg-amber-100 hover:border-amber-400 hover:bg-amber-200",
                              "border-emerald-300 bg-emerald-100 hover:border-emerald-400 hover:bg-emerald-200",
                            ] as const;
                            return (
                              <button
                                key={option.id}
                                type="button"
                                aria-pressed={answers[currentQuestion.id] === option.id}
                                onClick={() => chooseAnswer(currentQuestion.id, option.id)}
                                disabled={Boolean(answers[currentQuestion.id])}
                                className={`flex h-full min-h-0 w-full items-center justify-center gap-4 overflow-hidden rounded-xl border p-4 text-center transition-colors duration-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring disabled:cursor-default sm:p-6 ${answers[currentQuestion.id] ? (option.id === currentQuestion.correctOptionId ? "border-emerald-500 bg-emerald-50 text-emerald-950 ring-2 ring-emerald-300/60" : answers[currentQuestion.id] === option.id ? "border-red-400 bg-red-50 text-red-950 ring-2 ring-red-200/70" : "border-slate-200 bg-slate-100") : optionPalette[index % optionPalette.length]}`}
                              >
                                <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-white/80 text-base font-bold text-slate-800 sm:size-12 sm:text-lg">{String.fromCharCode(65 + index)}</span>
                                <span className="min-w-0 flex-1 whitespace-pre-wrap break-words font-bold leading-tight text-dark" style={{ fontSize: `clamp(1rem, ${optionFontSize}vw, 1.75rem)` }}>{option.text}</span>
                                {answers[currentQuestion.id] && option.id === currentQuestion.correctOptionId && <CheckCircle2 aria-label="Resposta correta" className="size-6 shrink-0 text-emerald-700 motion-safe:animate-bounce sm:size-7" />}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </section>
                  ) : (
                    <div className="space-y-5">
                      {questions.map((question, questionIndex) => (
                        <section key={question.id} className="rounded-2xl border border-border bg-surface p-5 shadow-sm sm:p-7">
                          <h2 className="text-base font-bold leading-6 text-dark"><span className="mr-2 text-primary">{questionIndex + 1}.</span>{question.statement}</h2>
                          <div className={question.images.length > 0 ? "mt-4 grid gap-5 lg:grid-cols-2 lg:items-start" : "mt-4"}>
                            {question.images.length > 0 && <div className="min-w-0"><ImageList images={question.images} /></div>}
                            <div className={question.images.length > 0 ? "min-w-0 space-y-2" : "grid gap-2 sm:grid-cols-2"}>
                              {question.options.map((option, index) => (
                                <label key={option.id} className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition ${answers[question.id] === option.id ? "border-primary bg-primary/5" : "border-sky-200 bg-white hover:border-sky-400"}`}>
                                  <input type="radio" name={question.id} value={option.id} checked={answers[question.id] === option.id} onChange={() => chooseAnswer(question.id, option.id)} className="mt-1 size-4 shrink-0 accent-accent" />
                                  <span className="min-w-0 flex-1"><span className="mr-2 text-sm font-semibold text-muted">{String.fromCharCode(65 + index)}.</span><span className="whitespace-pre-wrap text-sm leading-6 text-dark">{option.text}</span></span>
                                </label>
                              ))}
                            </div>
                          </div>
                        </section>
                      ))}
                      <section className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-5 sm:flex-row sm:items-center sm:justify-between">
                        <p className="text-sm text-muted">{t("activities.play.quiz.questionsAnswered", { answered: answeredCount, total: questions.length })}</p>
                        <button type="button" onClick={finishFromButton} disabled={answeredCount !== questions.length} className="min-h-11 rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-white hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-40" style={{ color: "var(--primary-foreground)" }}>{t("activities.play.finishQuiz")}</button>
                      </section>
                    </div>
                  )}
                </div>
              )}

              {phase === "abandoned" && (
                <section className="rounded-2xl border border-sky-200 bg-sky-50/50 p-6 shadow-sm sm:p-8">
                  <h2 className="text-xl font-bold text-dark">{t("activities.play.abandoned")}</h2>
                  <p className="mt-2 text-sm leading-6 text-muted">{t("activities.play.abandonedText")}</p>
                  <button type="button" onClick={() => setPhase("setup")} className="mt-5 min-h-11 rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-white hover:bg-primary-hover" style={{ color: "var(--primary-foreground)" }}>{t("play.backMode")}</button>
                </section>
              )}

              {phase === "finished" && (
                <section className="rounded-2xl border border-emerald-200 bg-emerald-50/40 p-5 shadow-sm sm:p-8">
                  {submitting ? (
                    <div role="status" className="flex items-center gap-3 text-sm font-medium text-muted"><LoaderCircle size={20} className="animate-spin" aria-hidden="true" />{t("activities.play.submitting")}</div>
                  ) : submitError ? (
                    <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
                      <p>{submitError}</p>
                      <button type="button" onClick={() => void retrySubmission()} disabled={submitting} className="mt-3 min-h-10 rounded-lg border border-red-300 px-3 font-semibold hover:bg-red-100 disabled:opacity-60">{t("play.submitRetry")}</button>
                    </div>
                  ) : (
                    <>
                      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                        <div>
                          <ConfettiCelebration active={canParticipateInRanking && attemptResult !== null && questions.length > 0 && correctCount === questions.length} />
                      <p className="text-sm font-semibold uppercase tracking-wide text-primary">{t("play.result")}</p>
                          <p className="mt-1 text-3xl font-bold text-dark">{canParticipateInRanking && attemptResult ? attemptResult.attempt.score : localScore}<span className="text-lg text-muted">/1000 {t("activities.play.points")}</span></p>
                          <p className="mt-2 text-sm text-muted">{t("activities.play.correctAnswers")}: {correctCount} de {questions.length}</p>
                          
                          
                        </div>
                        {canParticipateInRanking && attemptResult && <p className={`inline-flex items-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold ${attemptResult.isInRanking ? "bg-emerald-50 text-emerald-800" : "bg-background text-muted"}`}><Trophy size={18} aria-hidden="true" />{attemptResult.isInRanking ? t("activities.play.congratsTop5") : t("activities.play.resultNotTop5")}</p>}
                      </div>
                      {canParticipateInRanking && attemptResult && (
                        <div className="mt-7">
                          <div className="flex items-center gap-2"><Trophy size={20} className="text-primary" aria-hidden="true" /><h2 className="text-lg font-bold text-dark">{t("play.rankingUpdated")} — Top 5</h2></div>
                          <RankingList ranking={ranking} />
                        </div>
                      )}
                      <div className="mt-7 space-y-4">
                        <h2 className="text-lg font-bold text-dark">{t("activities.play.reviewAnswers")}</h2>
                        {questions.map((question, index) => {
                          const correctOptionId = attemptResult?.correctAnswers.find((answer) => answer.questionId === question.id)?.optionId ?? question.correctOptionId;
                          const isCorrect = correctOptionId.length > 0 && answers[question.id] === correctOptionId;
                          const correctOption = question.options.find((option) => option.id === correctOptionId);
                          const explanation = attemptResult?.correctAnswers.find((answer) => answer.questionId === question.id)?.explanation ?? question.explanation;
                          const chosenOption = question.options.find((option) => option.id === answers[question.id]);
                          return (
                            <article key={question.id} className="rounded-xl border border-border p-4">
                              <div className="flex items-start gap-2">
                                {isCorrect ? <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-emerald-600" aria-hidden="true" /> : <XCircle className="mt-0.5 size-5 shrink-0 text-red-600" aria-hidden="true" />}
                                <div className="min-w-0">
                                  <h3 className="font-semibold leading-6 text-dark">{index + 1}. {question.statement}</h3>
                                  <p className="mt-2 text-sm text-muted">{t("play.yourAnswer")}: <span className="font-medium text-dark">{chosenOption?.text ?? t("play.unanswered")}</span></p>
                                  {!isCorrect && <p className="mt-1 text-sm text-emerald-700">{t("play.correctAnswer")}: {correctOption?.text ?? t("activities.play.quiz.unavailableAnswer")}</p>}
                                  {explanation && <p className="mt-2 text-sm leading-6 text-muted">{explanation}</p>}
                                </div>
                              </div>
                            </article>
                          );
                        })}
                      </div>
                      <div className="mt-6 flex flex-col gap-3 sm:flex-row">
                        <button type="button" onClick={() => setPhase("setup")} className="min-h-11 rounded-xl border border-border px-5 py-3 text-sm font-semibold text-dark hover:bg-background">{t("play.backMode")}</button>
                        <button type="button" onClick={startQuiz} className="min-h-11 rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-white hover:bg-primary-hover" style={{ color: "var(--primary-foreground)" }}><Play size={17} className="mr-2 inline" aria-hidden="true" />{canParticipateInRanking ? t("play.retry") : t("play.tryAgain")}</button>
                      </div>
                    </>
                  )}
                </section>
              )}
            </>
          ) : null}
    </PublicActivityLayout>
  );
}
