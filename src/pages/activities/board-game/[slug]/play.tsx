import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/router";
import Link from "next/link";
import axios from "axios";
import { ArrowLeft, CheckCircle2, Dice6, LoaderCircle, Trophy } from "lucide-react";
import api from "@/lib/api";
import { useAuth } from "@/modules/auth/contexts/AuthContext";
import { BoardGamePlayerSetup, type BoardGamePlayerSelection } from "@/modules/activities/components/BoardGamePlayerSetup";
import { BoardGameBoard } from "@/modules/activities/components/BoardGameBoard";
import { BoardGameViewport } from "@/modules/activities/components/BoardGameViewport";
import { ConfettiCelebration } from "@/modules/activities/components/ConfettiCelebration";
import { playActivitySound } from "@/modules/users/utils/activitySounds";
import {
  boardGameSessionService,
  type BoardGameAnswerResult,
  type BoardGameSessionState,
  type BoardGameSessionStart,
} from "@/modules/activities/services/boardGameSessionService";
import { PublicActivityLayout } from "@/modules/activities/components/PublicActivityLayout";
import { useTranslation } from "@/hooks/useTranslation";

interface BoardGameActivityResponse {
  slug: string;
  type: string;
  version: {
    name: string;
    description: string | null;
    versionNumber: number;
  };
}

interface ApiErrorResponse {
  error?: { message?: string };
  message?: string;
}

function getErrorMessage(error: unknown, fallback: string): string {
  if (axios.isAxiosError<ApiErrorResponse>(error)) {
    return error.response?.data?.error?.message ?? error.response?.data?.message ?? fallback;
  }
  return error instanceof Error ? error.message : fallback;
}

function getBackHref(roles: string[] | undefined): string {
  if (!roles) return "/";
  if (roles.includes("TEACHER")) return "/teacher";
  if (roles.includes("STUDENT")) return "/student";
  if (roles.includes("ADMIN")) return "/admin";
  return "/";
}

function getSpecialFeedback(state: BoardGameSessionState, previousRevealedIds: string[], t: (key: import("@/lib/i18n/translations").TranslationKey, values?: Readonly<Record<string, string | number>>) => string): string {
  const newlyRevealedIds = state.revealedSpaceIds.filter((id) => !previousRevealedIds.includes(id));
  const newlyRevealedSpace = state.spaces.find((space) => space.id === newlyRevealedIds[0]);
  const revealedContent = newlyRevealedSpace?.content;
  switch (revealedContent?.type) {
    case "advance":
      return t("boardGame.play.specialAdvance", { steps: revealedContent.steps });
    case "restart":
      return t("boardGame.play.specialRestart");
    case "skip":
      return t("boardGame.play.specialSkip");
    default:
      if (state.skippedPlayerIds.length > 0) return t("boardGame.play.playerSkipped");
      return "";
  }
}

export default function BoardGamePlayPage() {
  const router = useRouter();
  const { user } = useAuth();
  const { t } = useTranslation();
  const slug = typeof router.query.slug === "string" ? router.query.slug : "";
  const [activity, setActivity] = useState<BoardGameActivityResponse | null>(null);
  const [session, setSession] = useState<BoardGameSessionState | null>(null);
  const [sessionToken, setSessionToken] = useState("");
  const [selectedOptionId, setSelectedOptionId] = useState("");
  const [feedback, setFeedback] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [animationComplete, setAnimationComplete] = useState(false);
  const [diceAnimating, setDiceAnimating] = useState(false);
  const [error, setError] = useState("");
  const celebratedWinnerIdRef = useRef<string | null>(null);

  const currentPlayer = session?.players[session.currentPlayerIndex] ?? null;
  const boardPlayers = useMemo(
    () => session?.players.map((player) => ({
      id: player.id,
      name: player.name,
      icon: player.avatar,
      color: player.color,
      position: player.position,
    })) ?? [],
    [session?.players],
  );
  const currentSpace = useMemo(
    () => session?.spaces.find((space) => space.position === currentPlayer?.position) ?? null,
    [session, currentPlayer],
  );
  const currentQuestion = currentSpace?.content?.type === "question" ? currentSpace.content : null;
  const winner = session?.players.find((player) => player.id === session.winnerPlayerId) ?? null;
  const backHref = getBackHref(user?.roles);

  useEffect(() => {
    if (!router.isReady || !slug) return;
    let active = true;
    void (async () => {
      try {
        const loaded = (await api.get<{ success: true; data: BoardGameActivityResponse }>(
          `/activities/${encodeURIComponent(slug)}/board-game/info`,
        )).data.data;
        if (!active) return;
        if (loaded.type !== "board_game") throw new Error(t("boardGame.play.invalidActivity"));
        setActivity(loaded);
      } catch (loadError: unknown) {
        if (active) setError(getErrorMessage(loadError, t("boardGame.play.loadError")));
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [router.isReady, slug, t]);

  const markAnimationComplete = useCallback(() => setAnimationComplete(true), []);

  useEffect(() => {
    if (session?.phase !== "COMPLETED" || !winner || !animationComplete || diceAnimating) return;
    if (celebratedWinnerIdRef.current === winner.id) return;
    celebratedWinnerIdRef.current = winner.id;
    playActivitySound("applause");
  }, [animationComplete, diceAnimating, session?.phase, winner]);

  const startGame = useCallback(async (selectedPlayers: BoardGamePlayerSelection[]) => {
    if (!activity || busy) return;
    setBusy(true);
    setError("");
    setFeedback("");
    try {
      const started: BoardGameSessionStart = await boardGameSessionService.start(
        activity.slug,
        selectedPlayers.map((player) => ({
          name: player.name,
          characterId: player.characterId,
        })),
      );
      celebratedWinnerIdRef.current = null;
      setSessionToken(started.sessionToken);
      setAnimationComplete(false);
      setSession(started.state);
    } catch (startError: unknown) {
      setError(getErrorMessage(startError, t("boardGame.play.startError")));
    } finally {
      setBusy(false);
    }
  }, [activity, busy, t]);

  const rollDice = useCallback(async () => {
    if (!activity || !sessionToken || busy || session?.phase !== "AWAITING_ROLL") return;
    setBusy(true);
    setError("");
    setSelectedOptionId("");
    try {
      const previousRevealedIds = session.revealedSpaceIds;
      const nextState = await boardGameSessionService.roll(activity.slug, sessionToken);
      setAnimationComplete(false);
      setSession(nextState);
      setDiceAnimating(true);
      setFeedback(getSpecialFeedback(nextState, previousRevealedIds, t));
      await new Promise<void>((resolve) => window.setTimeout(resolve, 2400));
      setDiceAnimating(false);
    } catch (rollError: unknown) {
      setError(getErrorMessage(rollError, t("boardGame.play.rollError")));
    } finally {
      setBusy(false);
    }
  }, [activity, busy, session, sessionToken, t]);

  const submitAnswer = useCallback(async () => {
    if (!activity || !sessionToken || !selectedOptionId || busy || session?.phase !== "AWAITING_ANSWER") return;
    setBusy(true);
    setError("");
    try {
      const result: BoardGameAnswerResult = await boardGameSessionService.answer(
        activity.slug,
        sessionToken,
        selectedOptionId,
      );
      setAnimationComplete(false);
      setSession(result);
      setFeedback(
        result.answerFeedback.isCorrect
          ? t("boardGame.play.correctAnswer", { explanation: result.answerFeedback.explanation })
          : t("boardGame.play.incorrectAnswer"),
      );
      setSelectedOptionId("");
    } catch (answerError: unknown) {
      setError(getErrorMessage(answerError, t("boardGame.play.answerError")));
    } finally {
      setBusy(false);
    }
  }, [activity, busy, selectedOptionId, session, sessionToken, t]);

  const header = (
    <div className="flex w-full min-w-0 items-center justify-between gap-3">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={() => void router.push(backHref)}
          aria-label={t("boardGame.play.exitGame")}
          className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg border border-border bg-surface text-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
        >
          <ArrowLeft size={18} aria-hidden="true" />
        </button>
        <div className="min-w-0">
          <h1 className="truncate text-sm font-bold text-dark sm:text-base">{activity?.version.name ?? t("boardGame.play.defaultTitle")}</h1>
          <p className="truncate text-xs text-muted">
            {currentPlayer ? t("boardGame.play.playerTurn", { name: currentPlayer.name })  : t("boardGame.play.inProgress")}
          </p>
        </div>
      </div>
      {session?.diceValue !== null && session?.diceValue !== undefined && (
        <div className="flex shrink-0 items-center gap-2 rounded-xl bg-primary/10 px-3 py-2 text-sm font-bold text-primary">
          <Dice6 size={18} aria-hidden="true" />
          {t("boardGame.play.die", { value: session.diceValue })}
        </div>
      )}
    </div>
  );

  if (session && activity) {
    const canInteract = animationComplete && !diceAnimating;
    const footer = (
      <div className="mx-auto w-full max-w-5xl space-y-2">
        {feedback && canInteract && <p role="status" className="text-center text-xs font-medium text-muted sm:text-sm">{feedback}</p>}
        {error && <p role="alert" className="text-center text-xs font-semibold text-red-600">{error}</p>}
        {session.phase === "AWAITING_ANSWER" && !canInteract && (
          <p role="status" className="text-center text-sm font-semibold text-muted">{t("boardGame.play.movingPiece")}</p>
        )}
        {session.phase === "AWAITING_ANSWER" && canInteract && currentQuestion && (
          <div className="space-y-2">
            <p className="text-center text-sm font-bold text-dark sm:text-base">{currentQuestion.statement}</p>
            <div className="grid grid-cols-2 gap-2">
              {currentQuestion.options.map((option, index) => (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => setSelectedOptionId(option.id)}
                  aria-pressed={selectedOptionId === option.id}
                  className={`min-h-10 rounded-xl border px-3 py-2 text-left text-xs font-semibold sm:text-sm ${selectedOptionId === option.id ? "border-primary bg-primary/10 text-primary" : "border-border bg-surface text-dark"}`}
                >
                  <span className="mr-2 text-muted">{String.fromCharCode(65 + index)}.</span>
                  {option.text}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => void submitAnswer()}
              disabled={!selectedOptionId || busy}
              className="mx-auto flex min-h-10 w-full max-w-sm items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
            >
              {busy ? <LoaderCircle size={17} className="animate-spin" aria-hidden="true" /> : <CheckCircle2 size={17} aria-hidden="true" />}
              {t("boardGame.play.confirmAnswer")}
            </button>
          </div>
        )}
        {session.phase === "AWAITING_ROLL" && canInteract && (
          <button
            type="button"
            onClick={() => void rollDice()}
            disabled={busy}
            className="mx-auto flex min-h-11 w-full max-w-sm items-center justify-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
          >
            {busy ? <LoaderCircle size={18} className="animate-spin" aria-hidden="true" /> : <Dice6 size={18} aria-hidden="true" />}
            {t("boardGame.play.rollDie")}
          </button>
        )}

      </div>
    );

    return (
      <BoardGameViewport header={header} footer={footer}>
        <ConfettiCelebration active={session.phase === "COMPLETED" && canInteract && Boolean(winner)} />
        {session.phase === "COMPLETED" && canInteract && winner && (
          <div className="pointer-events-none fixed inset-0 z-[110] flex items-center justify-center px-4" role="status" aria-live="polite">
            <div className="flex max-w-[min(90vw,48rem)] flex-col items-center gap-3 rounded-3xl border-4 border-amber-300 bg-white/95 px-8 py-7 text-center shadow-2xl backdrop-blur-sm sm:px-14 sm:py-10">
              <Trophy className="size-12 text-amber-500 sm:size-16" aria-hidden="true" />
              <p className="text-lg font-black uppercase tracking-wider text-amber-700 sm:text-2xl">{t("boardGame.play.winner", { name: "" }).replace(/[:\s]+$/, "")}</p>
              <p className="animate-pulse break-words text-3xl font-black text-emerald-700 drop-shadow-sm sm:text-5xl">{winner.name}</p>
            </div>
          </div>
        )}
        <div className="h-full min-h-0 w-full">
          <BoardGameBoard
            spaces={session.spaces}
            revealedSpaceIds={session.revealedSpaceIds}
            movementPath={session.movementPath}
            onAnimationComplete={markAnimationComplete}
            players={boardPlayers}
            isDiceRolling={diceAnimating}
            diceValue={session.diceValue}
          />
        </div>
      </BoardGameViewport>
    );
  }

  return (
    <PublicActivityLayout
      title={activity?.version.name ?? t("boardGame.play.defaultTitle")}
      description={activity?.version.description ?? t("boardGame.play.defaultDescription")}
    >
      {loading ? (
        <div role="status" className="rounded-xl border border-border bg-surface p-6 text-sm text-muted">{t("boardGame.play.loading")}</div>
      ) : error ? (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</p>
      ) : activity ? (
        <div className="space-y-5">
          <div className="rounded-2xl border border-border bg-surface p-5 sm:p-6">
            <h2 className="text-lg font-bold text-dark">{t("boardGame.play.howToPlay")}</h2>
            <p className="mt-2 text-sm leading-6 text-muted">
              {t("boardGame.play.instructions")}
            </p>
          </div>
          <BoardGamePlayerSetup onStart={(players) => void startGame(players)} isStarting={busy} />
          {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
          <Link href={backHref} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-border bg-surface px-4 py-2 text-sm font-semibold text-dark">
            <ArrowLeft size={16} aria-hidden="true" />
            Voltar
          </Link>
        </div>
      ) : null}
    </PublicActivityLayout>
  );
}
