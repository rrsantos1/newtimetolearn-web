import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { useRouter } from "next/router";
import { useTranslation } from "@/hooks/useTranslation";
import type { ActivityType } from "@/modules/activities/types/activityList.types";

interface ActivityShareButtonProps {
  slug: string;
  type: ActivityType;
  compact?: boolean;
}

const executionRoutes: Partial<Record<ActivityType, string>> = {
  word_search: "word-search",
  crossword: "crossword",
  quiz: "quiz",
  memory: "memory",
  listening: "listening",
  fill_in_blanks: "fill-in-blanks",
  word_matching: "word-matching",
  sentence_completion: "sentence-completion",
  sentence_order: "sentence-order",
  multiple_choice: "multiple-choice",
  mole_hit: "mole-hit",
  hangman: "hangman",
  board_game: "board-game",
  roulette: "roulette",
};

export function ActivityShareButton({
  slug,
  type,
  compact = false,
}: ActivityShareButtonProps) {
  const router = useRouter();
  const { t } = useTranslation();
  const [status, setStatus] = useState<"idle" | "copied" | "error">("idle");
  const route = executionRoutes[type];

  if (!route) return null;

  async function handleCopyLink(): Promise<void> {
    try {
      const localePrefix =
        router.locale && router.defaultLocale && router.locale !== router.defaultLocale
          ? `/${router.locale}`
          : "";
      const path = `${localePrefix}/activities/${route}/${encodeURIComponent(slug)}/play`;
      const url = new URL(path, window.location.origin).toString();

      await navigator.clipboard.writeText(url);
      setStatus("copied");
    } catch {
      setStatus("error");
    }
  }

  const label =
    status === "copied"
      ? t("activities.linkCopied")
      : status === "error"
        ? t("activities.copyLinkError")
        : t("activities.copyLink");

  return (
    <div className="flex flex-col items-start gap-1">
      <button
        type="button"
        onClick={() => void handleCopyLink()}
        aria-label={label}
        title={label}
        className={compact
          ? "inline-flex size-11 items-center justify-center rounded-xl border border-border text-muted transition hover:border-primary hover:bg-primary/5 hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
          : "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-border px-3 py-2 text-sm font-semibold text-dark transition hover:border-primary hover:bg-primary/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"}
      >
        {status === "copied" ? (
          <Check size={19} aria-hidden="true" />
        ) : (
          <Copy size={19} aria-hidden="true" />
        )}
        {!compact && label}
      </button>
      <span className="sr-only" role="status" aria-live="polite">
        {status === "copied" ? label : status === "error" ? label : ""}
      </span>
    </div>
  );
}
