import { Fragment, useEffect, useMemo, useState } from "react";
import type { DragEvent, ReactNode } from "react";
import { useRouter } from "next/router";
import axios from "axios";
import Link from "next/link";
import { ArrowLeft, Undo2 } from "lucide-react";
import { useAuth } from "@/modules/auth/contexts/AuthContext";
import { useTranslation } from "@/hooks/useTranslation";
import { confirmActivityRanking } from "@/modules/activities/utils/confirmActivityRanking";
import { useActivityParticipant } from "@/modules/activities/hooks/useActivityParticipant";
import { AnonymousParticipantField } from "@/modules/activities/components/AnonymousParticipantField";
import { PublicActivityLayout } from "@/modules/activities/components/PublicActivityLayout";
import { getPublicActivityExecutionService } from "@/modules/activities/services/getPublicActivityExecutionService";
import { fillInBlanksService } from "@/modules/activities/services/fillInBlanksService";
import type { FillInBlanksExecution, FillInBlanksResult } from "@/modules/activities/services/fillInBlanksService";

type Answers = Record<string, string>;
type Phase = "ready" | "playing" | "finished";

function getError(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as { error?: { message?: string }; message?: string } | undefined;
    return data?.error?.message ?? data?.message ?? "Não foi possível concluir a atividade.";
  }
  return error instanceof Error ? error.message : "Ocorreu um erro inesperado.";
}
function maskText(text: string, blanks: Array<{ startOffset: number; endOffset: number }>): string {
  let masked = text;
  for (const blank of [...blanks].sort((first, second) => second.startOffset - first.startOffset)) {
    if (blank.startOffset >= 0 && blank.endOffset > blank.startOffset && blank.endOffset <= masked.length) {
      masked = masked.slice(0, blank.startOffset) + " ".repeat(blank.endOffset - blank.startOffset) + masked.slice(blank.endOffset);
    }
  }
  return masked;
}
function shuffle<T>(items: T[]): T[] {
  const values = [...items];
  for (let index = values.length - 1; index > 0; index -= 1) {
    const target = Math.floor(Math.random() * (index + 1));
    [values[index], values[target]] = [values[target]!, values[index]!];
  }
  return values;
}
function sanitizeExecution(data: FillInBlanksExecution): FillInBlanksExecution {
  const rawContent = data.version.content;
  const answerMode = rawContent.answerMode ?? "TRADITIONAL";
  const rawTexts = rawContent.texts ?? [{
    id: "text-1",
    title: "",
    text: rawContent.text ?? "",
    blanks: rawContent.blanks ?? [],
  }];
  return {
    ...data,
    version: {
      ...data.version,
      content: {
        ...rawContent,
        answerMode,
        texts: rawTexts.map((item) => {
          const rawBlanks = item.blanks;
          const text = item.text;
          const blanks = rawBlanks.map((blank) => ({
            id: blank.id,
            startOffset: blank.startOffset,
            endOffset: blank.endOffset,
            choices: blank.choices?.length
              ? shuffle(blank.choices)
              : answerMode === "TRADITIONAL" && (blank.options?.length ?? 0) > 0
                ? shuffle([...(blank.answers ?? []), ...(blank.options ?? [])])
                : [],
          }));
          const wordBank = item.wordBank ?? (answerMode === "WORD_BANK"
            ? [...new Map(rawBlanks.flatMap((blank) => blank.answers ?? [])
                .map((answer) => [answer.toLocaleLowerCase("pt-BR"), answer] as const)).values()]
            : undefined);
          return {
            ...item,
            text: maskText(text, rawBlanks),
            blanks,
            ...(wordBank ? { wordBank: shuffle(wordBank) } : {}),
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
  const [selectedWords, setSelectedWords] = useState<Record<string, string>>({});
  const [undoHistory, setUndoHistory] = useState<Record<string, Array<{ blankId: string; previousValue: string }>>>({});
  const [sessionToken, setSessionToken] = useState("");
  const [result, setResult] = useState<FillInBlanksResult | null>(null);
  const [ranking, setRanking] = useState<FillInBlanksResult["ranking"]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [includeInRanking, setIncludeInRanking] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!router.isReady || !slug) return;
    let cancelled = false;
    async function load(): Promise<void> {
      try {
        const loaded = user ? await fillInBlanksService.getExecution(slug)
          : await getPublicActivityExecutionService.execute<FillInBlanksExecution>(slug);
        if (cancelled) return;
        if (loaded.type !== "fill_in_blanks" || loaded.version.content.texts.length === 0
          || loaded.version.content.texts.every((item) => item.blanks.length === 0)) {
          throw new Error(t("activities.play.fillInBlanks.notReady"));
        }
        setActivity(sanitizeExecution(loaded));
        try { setRanking(await fillInBlanksService.getRanking(slug)); } catch { setRanking([]); }
      } catch (caught: unknown) {
        if (!cancelled) setError(getError(caught));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => { cancelled = true; };
  }, [router.isReady, slug, user, t]);

  const texts = activity?.version.content.texts ?? [];
  const blanks = useMemo(() => texts.flatMap((item) => item.blanks), [texts]);
  const answeredCount = blanks.filter((blank) => Boolean(answers[blank.id]?.trim())).length;

  async function start(): Promise<void> {
    setError("");
    try {
      const session = await fillInBlanksService.startSession(slug, participant.payload());
      setSessionToken(session.sessionToken);
      setPhase("playing");
    } catch (caught: unknown) { setError(getError(caught)); }
  }
  async function finish(): Promise<void> {
    if (!sessionToken) return;
    const shouldIncludeInRanking = confirmActivityRanking(isTeacherOrAdmin);
    setIncludeInRanking(shouldIncludeInRanking);
        setSubmitting(true);
    setError("");
    try {
      const payload = Object.entries(answers).filter(([, value]) => value.trim().length > 0)
        .map(([itemId, selectedId]) => ({ itemId, selectedId: selectedId.trim() }));
      const completed = await fillInBlanksService.finishSession(slug, sessionToken, payload, participant.participantId || undefined, shouldIncludeInRanking);
      setResult(completed);
      setPhase("finished");
    } catch (caught: unknown) { setError(getError(caught)); }
    finally { setSubmitting(false); }
  }
  function changeAnswer(textId: string, blankId: string, value: string): void {
    setUndoHistory((current) => ({
      ...current,
      [textId]: [...(current[textId] ?? []), { blankId, previousValue: answers[blankId] ?? "" }],
    }));
    setAnswers((current) => ({ ...current, [blankId]: value }));
    setSelectedWords((current) => ({ ...current, [textId]: "" }));
  }
  function assignWord(textId: string, blankId: string, word: string): void {
    changeAnswer(textId, blankId, word);
  }
  function undoLastAction(textId: string): void {
    const history = undoHistory[textId] ?? [];
    const lastAction = history[history.length - 1];
    if (!lastAction) return;
    setAnswers((current) => ({ ...current, [lastAction.blankId]: lastAction.previousValue }));
    setUndoHistory((current) => ({ ...current, [textId]: history.slice(0, -1) }));
    setSelectedWords((current) => ({ ...current, [textId]: "" }));
  }
  function renderPassage(textId: string, text: string, passageBlanks: typeof blanks): ReactNode {
    const parts: ReactNode[] = [];
    let cursor = 0;
    passageBlanks.forEach((blank, index) => {
      if (blank.startOffset < cursor || blank.endOffset > text.length) return;
      const label = t("activities.play.fillInBlanks.blankLabel", { index: index + 1 });
      parts.push(<Fragment key={blank.id}>
        <span className="whitespace-pre-wrap">{text.slice(cursor, blank.startOffset)}</span>
        {activity?.version.content.answerMode === "WORD_BANK" ? (
          <button type="button" disabled={phase !== "playing"} onDragOver={(event) => event.preventDefault()}
            onDrop={(event: DragEvent<HTMLButtonElement>) => { event.preventDefault(); const word = event.dataTransfer.getData("text/plain"); if (word) assignWord(textId, blank.id, word); }}
            onClick={() => {
              const selected = selectedWords[textId];
              if (selected) assignWord(textId, blank.id, selected);
              else if (answers[blank.id]) {
                changeAnswer(textId, blank.id, "");
              }
            }}
            aria-label={label} className="mx-1 inline-flex min-h-10 min-w-24 items-center justify-center rounded-lg border border-amber-300 bg-linear-to-br from-amber-100 via-orange-100 to-rose-100 px-3 text-base font-medium text-dark shadow-sm focus-visible:outline-2 focus-visible:outline-focus-ring">
            {answers[blank.id] || "_____"}
          </button>
        ) : blank.choices.length > 0 ? (
          <select aria-label={label} disabled={phase !== "playing"} value={answers[blank.id] ?? ""}
            onChange={(event) => setAnswers((current) => ({ ...current, [blank.id]: event.target.value }))}
            className="mx-1 inline-block min-h-10 max-w-full rounded-lg border border-primary/50 bg-background px-2 text-base text-dark focus-visible:outline-2 focus-visible:outline-focus-ring">
            <option value="">{t("activities.play.fillInBlanks.select")}</option>
            {blank.choices.map((choice) => <option key={choice} value={choice}>{choice}</option>)}
          </select>
        ) : (
          <input aria-label={label} autoComplete="off" disabled={phase !== "playing"} value={answers[blank.id] ?? ""}
            onChange={(event) => setAnswers((current) => ({ ...current, [blank.id]: event.target.value }))}
            className="mx-1 inline-block min-h-10 w-32 max-w-full rounded-lg border border-primary/50 bg-background px-2 text-center text-base text-dark focus-visible:outline-2 focus-visible:outline-focus-ring sm:w-40" />
        )}
      </Fragment>);
      cursor = blank.endOffset;
    });
    parts.push(<span key="tail" className="whitespace-pre-wrap">{text.slice(cursor)}</span>);
    return <p className="text-base leading-10 text-dark sm:text-lg">{parts}</p>;
  }

  return (
    <PublicActivityLayout immersive title={activity?.version.name ?? t("activities.play.fillInBlanks.title")}
      description={activity?.version.description ?? t("activities.play.fillInBlanks.description")}
      titleActions={<Link href={!user ? "/" : user.roles.includes("TEACHER") ? "/teacher" : user.roles.includes("ADMIN") ? "/admin" : "/student/activities"}
        className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-border bg-surface px-3 py-2 text-sm font-medium text-muted hover:text-dark">
        <ArrowLeft size={16} aria-hidden="true" />{!user ? t("play.home") : t("play.back")}
      </Link>}>
      <main className="mx-auto w-full px-0 py-1">
        {loading ? <p className="py-12 text-center text-muted">{t("play.loading")}</p> : activity ? <>
          {phase === "ready" && ranking.length > 0 && <section className="mt-5 rounded-2xl border border-amber-200 bg-amber-50 p-5">
            <h2 className="font-semibold text-amber-950">🏆 {t("play.ranking")}</h2><ol className="mt-3 divide-y divide-border rounded-xl border border-border">
              {ranking.map((entry) => <li key={`${entry.position}-${entry.createdAt}`} className="flex justify-between gap-3 px-3 py-3 text-sm"><span>{entry.position}. {entry.studentName}</span><strong>{entry.score} pts</strong></li>)}
            </ol></section>}
          {phase === "ready" && <section className="mt-5 rounded-2xl border border-violet-200 bg-violet-50 p-5 sm:p-7">
            {!user && <div className="mb-4"><AnonymousParticipantField value={participant.studentName} onChange={participant.setStudentName} /></div>}
            <p className="text-sm text-muted">{t("activities.play.fillInBlanks.blankCount", { count: blanks.length })} · {t("activities.play.fillInBlanks.textCount", { count: texts.length })}</p>
            {activity.version.content.instructions && <p className="mt-3 text-sm leading-6 text-violet-950">{activity.version.content.instructions}</p>}
            <button type="button" onClick={() => void start()} disabled={!participant.isNameValid} className="mt-4 min-h-11 w-full rounded-xl bg-violet-700 px-5 py-3 font-semibold text-white disabled:opacity-50">{t("play.start")}</button>
          </section>}
          {phase === "playing" && <section className="mt-5 rounded-2xl border border-cyan-200 bg-cyan-50 p-5 sm:p-7">
            <div className="mb-4 flex justify-between text-sm text-muted"><span>{t("activities.play.fillInBlanks.progress", { answered: answeredCount, total: blanks.length })}</span><span>{Math.round((answeredCount / blanks.length) * 100)}%</span></div>
            <div className="space-y-5">
              {texts.map((item, index) => <div key={item.id} className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(260px,0.34fr)]">
                <article className="min-w-0 rounded-xl border border-cyan-200 bg-white p-4 sm:p-5">
                  <h2 className="mb-3 font-semibold text-dark">{item.title || t("activities.play.fillInBlanks.textTitle", { index: index + 1 })}</h2>
                  {renderPassage(item.id, item.text, item.blanks)}
                </article>
                {activity.version.content.answerMode === "WORD_BANK" && item.wordBank && <aside className="min-w-0 rounded-2xl border border-border bg-surface p-4 sm:p-5 lg:sticky lg:top-4">
                  <h3 className="text-sm font-semibold text-dark">{t("activities.play.fillInBlanks.wordBank")}</h3>
                  <p className="mt-1 text-sm text-muted">{t("activities.play.fillInBlanks.dragInstructions")}</p>
                  <button type="button" onClick={() => undoLastAction(item.id)} disabled={(undoHistory[item.id]?.length ?? 0) === 0}
                    className="mt-3 inline-flex min-h-9 items-center gap-2 rounded-lg border border-border bg-background px-3 py-2 text-sm font-semibold text-dark transition hover:bg-muted/20 disabled:cursor-not-allowed disabled:opacity-40">
                    <Undo2 size={16} aria-hidden="true" />{t("play.undo")}
                  </button>
                  <div className="mt-4 grid grid-cols-2 gap-3">
                    {item.wordBank.map((word, wordIndex) => {
                      const used = item.blanks.some((blank) => answers[blank.id] === word);
                      const selected = selectedWords[item.id] === word;
                      return <button key={`${item.id}-${wordIndex}`} type="button" draggable={!used && phase === "playing"}
                        disabled={used || phase !== "playing"} onDragStart={(event) => event.dataTransfer.setData("text/plain", word)}
                        onClick={() => setSelectedWords((current) => ({ ...current, [item.id]: current[item.id] === word ? "" : word }))}
                        aria-pressed={selected}
                        className={`min-h-14 min-w-0 wrap-break-word rounded-xl border p-3 text-left text-sm font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring disabled:cursor-not-allowed disabled:opacity-50 ${used ? "border-border bg-background text-muted" : selected ? "border-orange-500 bg-orange-200 ring-2 ring-orange-300/60 text-dark" : "border-amber-300 bg-linear-to-br from-amber-100 via-orange-100 to-rose-100 text-dark shadow-sm hover:border-orange-400 hover:from-amber-200 hover:via-orange-200 hover:to-rose-200"}`}>
                        {word}
                      </button>;
                    })}
                  </div>
                </aside>}
              </div>)}
            </div>
            <button type="button" onClick={() => void finish()} disabled={submitting} className="mt-6 min-h-11 w-full rounded-xl bg-cyan-700 px-5 py-3 font-semibold text-white disabled:opacity-50">{submitting ? t("play.correcting") : t("play.finish")}</button>
          </section>}
          {phase === "finished" && result && <section className="mt-5 rounded-2xl border border-emerald-200 bg-emerald-50 p-5 sm:p-7">
            <h2 className="text-xl font-bold text-dark">{t("activities.play.fillInBlanks.completed")}</h2>
            <p className="mt-2 text-3xl font-bold text-primary">{result.attempt.score} {t("play.points")}</p>
            <p className="mt-1 text-sm text-muted">{t("activities.play.fillInBlanks.correctAnswers", { correct: result.attempt.correctCount, total: result.attempt.totalItems })}</p>
            <div className="mt-5 space-y-2">{result.corrections.map((correction, index) => <div key={correction.itemId} className="flex flex-wrap justify-between gap-2 rounded-lg border border-border p-3 text-sm">
              <span>{t("activities.play.fillInBlanks.correction", { index: index + 1 })}</span><strong className={correction.isCorrect ? "text-emerald-700" : "text-red-700"}>{correction.expectedId}</strong>
            </div>)}</div>
          </section>}
          {error && <p role="alert" className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        </> : <p role="alert" className="py-12 text-center text-red-700">{error}</p>}
      </main>
    </PublicActivityLayout>
  );
}
