import { useEffect, useState } from "react";
import { ActivityCoverImage } from "@/modules/activities/components/ActivityCoverImage";
import { ActivityShareButton } from "@/modules/activities/components/ActivityShareButton";
import Link from "next/link";
import axios from "axios";
import {
  AlertCircle,
  ArrowLeft,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Gamepad2,
  Search,
  SlidersHorizontal,
} from "lucide-react";
import { RoleBasedLayout } from "@/components/layout/RoleBasedLayout";
import { useTranslation } from "@/hooks/useTranslation";
import { listActivitiesService } from "@/modules/activities/services/listActivitiesService";
import type {
  ActivityDifficulty,
  ActivityType,
  ActivityListData,
  ListedActivity,
} from "@/modules/activities/types/activityList.types";
import { activityTypeTranslationKeys } from "@/modules/activities/types/activityCatalog";
import type { TranslationKey } from "@/lib/i18n/translations";

const PAGE_SIZE = 12;

const difficultyKeys: Record<ActivityDifficulty, "activities.difficulty.easy" | "activities.difficulty.medium" | "activities.difficulty.hard"> = {
  EASY: "activities.difficulty.easy",
  MEDIUM: "activities.difficulty.medium",
  HARD: "activities.difficulty.hard",
};

function getErrorMessage(error: unknown, t: (key: TranslationKey) => string): string {
  if (axios.isAxiosError(error)) {
    const responseData = error.response?.data as
      | { error?: { message?: string }; message?: string }
      | undefined;

    return (
      responseData?.error?.message ??
      responseData?.message ??
      t("activities.student.loadError")
    );
  }

  return t("activities.student.unexpectedError");
}

function getActivityName(activity: ListedActivity, t: (key: TranslationKey) => string): string {
  return (
    activity.publishedVersion?.name ??
    activity.latestVersion?.name ??
    t("activities.student.untitled")
  );
}

function formatDate(value: string, locale: string, t: (key: TranslationKey) => string): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return t("activities.student.dateUnavailable");
  }

  return new Intl.DateTimeFormat(locale, {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

export default function ExploreActivitiesPage() {
  const { t, locale } = useTranslation();
  const [result, setResult] = useState<ActivityListData | null>(null);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<ActivityType | "ALL">("ALL");
  const [difficultyFilter, setDifficultyFilter] = useState<
    ActivityDifficulty | "ALL"
  >("ALL");
  const [page, setPage] = useState(1);
  const [loadedRequestKey, setLoadedRequestKey] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  const requestKey = JSON.stringify({
    page,
    search: search.trim(),
    typeFilter,
    difficultyFilter,
    reloadKey,
  });
  const isLoading = loadedRequestKey !== requestKey;

  useEffect(() => {
    let cancelled = false;

    listActivitiesService
      .execute(page, PAGE_SIZE, "explore", {
        ...(search.trim() ? { search: search.trim() } : {}),
        ...(typeFilter !== "ALL" ? { type: typeFilter } : {}),
        ...(difficultyFilter !== "ALL" ? { difficulty: difficultyFilter } : {}),
      })
      .then((data) => {
        if (cancelled) return;
        setResult(data);
        setErrorMessage("");
        setLoadedRequestKey(requestKey);
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setErrorMessage(getErrorMessage(error, t));
        setLoadedRequestKey(requestKey);
      });

    return () => {
      cancelled = true;
    };
  }, [page, search, typeFilter, difficultyFilter, reloadKey, requestKey, t]);

  return (
    <RoleBasedLayout
      area="student"
      allowedRoles={["STUDENT"]}
      title={t("activities.student.title")}
      description={t("activities.student.description")}
      titleActions={(
        <Link
          href="/dashboard"
          className="inline-flex min-h-10 shrink-0 items-center gap-2 rounded-xl border border-border bg-surface px-3 text-sm font-semibold text-dark transition hover:bg-background focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
        >
          <ArrowLeft size={16} aria-hidden="true" />
          {t("activities.dashboard")}
        </Link>
      )}
    >
      <section className="mb-6 rounded-2xl border border-border bg-surface p-4 shadow-sm sm:p-5">
        <div className="mb-4 flex items-center gap-2 text-sm font-semibold text-dark">
          <SlidersHorizontal size={17} aria-hidden="true" />
          {t("activities.filters")}
        </div>

        <div className="grid gap-3 md:grid-cols-3">
          <label className="relative block md:col-span-1">
            <span className="sr-only">{t("activities.searchLabel")}</span>
            <Search
              size={17}
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
            />
            <input
              type="search"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              placeholder={t("activities.searchPlaceholder")}
              className="min-h-11 w-full rounded-xl border border-border bg-background pl-10 pr-3 text-sm text-dark outline-none transition placeholder:text-muted focus:border-primary focus:ring-2 focus:ring-primary/15"
            />
          </label>

          <label className="block">
            <span className="sr-only">{t("activities.filterType")}</span>
            <select
              value={typeFilter}
              onChange={(event) => {
                setTypeFilter(event.target.value as ActivityType | "ALL");
                setPage(1);
              }}
              className="min-h-11 w-full rounded-xl border border-border bg-background px-3 text-sm text-dark outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15"
            >
              <option value="ALL">{t("activities.allTypes")}</option>
              {Object.entries(activityTypeTranslationKeys).map(([value, key]) => (
                <option key={value} value={value}>
                  {t(key)}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="sr-only">{t("activities.filterDifficulty")}</span>
            <select
              value={difficultyFilter}
              onChange={(event) => {
                setDifficultyFilter(
                  event.target.value as ActivityDifficulty | "ALL",
                );
                setPage(1);
              }}
              className="min-h-11 w-full rounded-xl border border-border bg-background px-3 text-sm text-dark outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15"
            >
              <option value="ALL">{t("activities.allDifficulties")}</option>
              {Object.entries(difficultyKeys).map(([value, key]) => (
                <option key={value} value={value}>
                  {t(key)}
                </option>
              ))}
            </select>
          </label>
        </div>
      </section>

      {errorMessage && (
        <section
          role="alert"
          className="mb-6 flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-800"
        >
          <AlertCircle size={20} className="mt-0.5 shrink-0" aria-hidden="true" />
          <p className="leading-6">{errorMessage}</p>
          <button
            type="button"
            onClick={() => setReloadKey((current) => current + 1)}
            className="ml-auto shrink-0 rounded-lg border border-red-300 px-3 py-2 font-semibold transition hover:bg-red-100"
          >
            {t("activities.retry")}
          </button>
        </section>
      )}

      {isLoading ? (
        <section
          aria-live="polite"
          className="rounded-2xl border border-border bg-surface p-10 text-center shadow-sm"
        >
          <span className="mx-auto mb-4 block size-8 animate-spin rounded-full border-2 border-primary border-r-transparent" />
          <p className="text-sm text-muted">{t("activities.loading")}</p>
        </section>
      ) : !errorMessage && result && result.items.length === 0 ? (
        <section className="rounded-2xl border border-border bg-surface px-6 py-12 text-center shadow-sm">
          <span className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <BookOpen size={26} aria-hidden="true" />
          </span>
          <h2 className="mt-5 text-lg font-semibold text-dark">
            {t("activities.noneFound")}
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted">
            {search || typeFilter !== "ALL" || difficultyFilter !== "ALL"
              ? t("activities.adjustFilters")
              : t("activities.awaitPublication")}
          </p>
          {(search || typeFilter !== "ALL" || difficultyFilter !== "ALL") && (
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setTypeFilter("ALL");
                setDifficultyFilter("ALL");
                setPage(1);
              }}
              className="mt-5 inline-flex min-h-10 items-center justify-center rounded-xl border border-border px-4 py-2 text-sm font-semibold text-dark transition hover:bg-background"
            >
              {t("activities.clearFilters")}
            </button>
          )}
        </section>
      ) : !errorMessage && result ? (
        <>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-muted" aria-live="polite">
              {result.pagination.total === 1
                ? t("activities.countOne")
                : t("activities.countMany").replace("{count}", String(result.pagination.total))}
            </p>
          </div>

          <section
            aria-label={t("activities.availableList")}
            className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
          >
            {result.items.map((activity, index) => (
              <article
                key={activity.slug}
                className="flex flex-col rounded-2xl border border-border bg-surface p-5 shadow-sm transition hover:border-accent/40 hover:shadow-md sm:p-6"
              >
                <div className="mb-4 flex items-start gap-4">
                <ActivityCoverImage type={activity.type} coverImageUrl={activity.coverImageUrl} altText={activity.coverAltText ?? getActivityName(activity, t)} className="w-[42%] max-w-56 shrink-0" loading={index === 0 ? "eager" : "lazy"} />
                <div className="flex min-w-0 flex-col gap-2 pt-1 text-xs text-muted">
                  {activity.latestVersion && (
                    <span>
                      {t("activities.difficulty")}{" "}
                      <strong className="font-semibold text-dark">
                        {t(difficultyKeys[activity.latestVersion.difficulty])}
                      </strong>
                    </span>
                  )}
                  
                  <span>{t("activities.publishedAt").replace("{date}", formatDate(activity.createdAt, locale, t))}</span>
                </div>
              </div>
                <div className="flex-1">
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted">
                      {t(activityTypeTranslationKeys[activity.type])}
                    </p>
                    <span className="inline-flex shrink-0 items-center rounded-full border border-green-200 bg-green-50 px-3 py-1 text-xs font-semibold text-green-800">
                      {t("activities.status.published")}
                    </span>
                  </div>

                  <h2 className="mt-2 wrap-break-word text-lg font-semibold text-dark">
                    {getActivityName(activity, t)}
                  </h2>

                  {activity.latestVersion?.description && (
                    <p className="mt-2 line-clamp-3 text-sm leading-6 text-muted">
                      {activity.latestVersion.description}
                    </p>
                  )}
                </div>

                <div className="mt-5 flex items-center justify-between gap-3">
                  <span className="text-xs text-muted">
                    {activity.executionCount}{" "}
                    {activity.executionCount === 1 ? t("activities.executionCountOne") : t("activities.executionCountMany")}
                  </span>

                  <ActivityShareButton slug={activity.slug} type={activity.type} />
                  {activity.type === "word_search" ? (
                    <Link
                      href={`/activities/word-search/${encodeURIComponent(activity.slug)}/play`}
                      className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-dark px-4 py-2 text-sm font-semibold text-white transition hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring" style={{ color: "var(--primary-foreground)" }}
                    >
                      <Gamepad2 size={16} aria-hidden="true" />
                      {t("activities.execute")}
                    </Link>
                  ) : activity.type === "roulette" ? (
                    <Link href={`/activities/roulette/${encodeURIComponent(activity.slug)}/play`} className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-dark px-4 py-2 text-sm font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring" style={{ color: "var(--primary-foreground)" }}>
                      <Gamepad2 size={16} aria-hidden="true" /> {t("activities.execute")}
                    </Link>
                  ) : activity.type === "crossword" ? (
                    <Link
                      href={`/activities/crossword/${encodeURIComponent(activity.slug)}/play`}
                      className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-dark px-4 py-2 text-sm font-semibold text-white transition hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring" style={{ color: "var(--primary-foreground)" }}
                    >
                      <Gamepad2 size={16} aria-hidden="true" />
                      {t("activities.execute")}
                    </Link>
                  ) : activity.type === "quiz" ? (
                    <Link
                      href={`/activities/quiz/${encodeURIComponent(activity.slug)}/play`}
                      className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-dark px-4 py-2 text-sm font-semibold text-white transition hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
                      style={{ color: "var(--primary-foreground)" }}
                    >
                      <Gamepad2 size={16} aria-hidden="true" />
                      {t("activities.execute")}
                    </Link>
                  ) : activity.type === "memory" ? (
                    <Link href={`/activities/memory/${encodeURIComponent(activity.slug)}/play`} className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-dark px-4 py-2 text-sm font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring" style={{ color: "var(--primary-foreground)" }}>
                      <Gamepad2 size={16} aria-hidden="true" /> {t("activities.execute")}
                    </Link>
                  ) : activity.type === "listening" ? (
                    <Link href={`/activities/listening/${encodeURIComponent(activity.slug)}/play`} className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-dark px-4 py-2 text-sm font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring" style={{ color: "var(--primary-foreground)" }}>
                      <Gamepad2 size={16} aria-hidden="true" /> {t("activities.execute")}
                    </Link>
                  ) : activity.type === "multiple_choice" ? (
                    <Link href={`/activities/multiple-choice/${encodeURIComponent(activity.slug)}/play`} className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-dark px-4 py-2 text-sm font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring" style={{ color: "var(--primary-foreground)" }}>
                      <Gamepad2 size={16} aria-hidden="true" /> {t("activities.execute")}
                    </Link>
                  ) : activity.type === "word_matching" ? (
                    <Link href={`/activities/word-matching/${encodeURIComponent(activity.slug)}/play`} className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-dark px-4 py-2 text-sm font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring" style={{ color: "var(--primary-foreground)" }}>
                      <Gamepad2 size={16} aria-hidden="true" /> {t("activities.execute")}
                    </Link>
                  ) : activity.type === "sentence_order" ? (
                    <Link href={`/activities/sentence-order/${encodeURIComponent(activity.slug)}/play`} className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-dark px-4 py-2 text-sm font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring" style={{ color: "var(--primary-foreground)" }}><Gamepad2 size={16} aria-hidden="true" /> {t("activities.execute")}</Link>
                  ) : activity.type === "sentence_completion" ? (
                    <Link href={`/activities/sentence-completion/${encodeURIComponent(activity.slug)}/play`} className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-dark px-4 py-2 text-sm font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring" style={{ color: "var(--primary-foreground)" }}>
                      <Gamepad2 size={16} aria-hidden="true" /> {t("activities.execute")}
                    </Link>
                  ) : activity.type === "fill_in_blanks" ? (
                    <Link href={`/activities/fill-in-blanks/${encodeURIComponent(activity.slug)}/play`} className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-dark px-4 py-2 text-sm font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring" style={{ color: "var(--primary-foreground)" }}>
                      <Gamepad2 size={16} aria-hidden="true" /> {t("activities.execute")}
                    </Link>
                  ) : activity.type === "mole_hit" ? (
                    <Link href={`/activities/mole-hit/${encodeURIComponent(activity.slug)}/play`} className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-dark px-4 py-2 text-sm font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring" style={{ color: "var(--primary-foreground)" }}>
                      <Gamepad2 size={16} aria-hidden="true" /> {t("activities.execute")}
                    </Link>
                  ) : activity.type === "hangman" ? (
                    <Link href={`/activities/hangman/${encodeURIComponent(activity.slug)}/play`} className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-dark px-4 py-2 text-sm font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring" style={{ color: "var(--primary-foreground)" }}>
                      <Gamepad2 size={16} aria-hidden="true" /> {t("activities.execute")}
                    </Link>
                  ) : (
                    <span className="inline-flex min-h-10 items-center rounded-lg border border-border px-4 py-2 text-xs font-medium text-muted">
                      {t("activities.comingSoon")}
                    </span>
                  )}
                </div>
              </article>
            ))}
          </section>

          {result.pagination.totalPages > 1 && (
            <nav
              aria-label={t("activities.libraryPagination")}
              className="mt-8 flex items-center justify-center gap-3"
            >
              <button
                type="button"
                onClick={() => setPage((current) => Math.max(1, current - 1))}
                disabled={page <= 1 || isLoading}
                className="inline-flex min-h-10 items-center gap-1 rounded-xl border border-border px-3 text-sm font-medium text-dark transition hover:bg-surface disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronLeft size={17} aria-hidden="true" />
                {t("activities.previous")}
              </button>
              <span className="text-sm text-muted">
                {t("activities.pageOf").replace("{page}", String(result.pagination.page)).replace("{total}", String(result.pagination.totalPages))}
              </span>
              <button
                type="button"
                onClick={() =>
                  setPage((current) =>
                    Math.min(result.pagination.totalPages, current + 1),
                  )
                }
                disabled={page >= result.pagination.totalPages || isLoading}
                className="inline-flex min-h-10 items-center gap-1 rounded-xl border border-border px-3 text-sm font-medium text-dark transition hover:bg-surface disabled:cursor-not-allowed disabled:opacity-40"
              >
                {t("activities.next")}
                <ChevronRight size={17} aria-hidden="true" />
              </button>
            </nav>
          )}
        </>
      ) : null}
    </RoleBasedLayout>
  );
}
