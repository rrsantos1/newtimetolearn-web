import { useEffect, useState } from "react";
import axios from "axios";
import type { GetServerSideProps } from "next";
import Head from "next/head";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Gamepad2 } from "lucide-react";
import { PublicHeader } from "@/components/layout/PublicHeader";
import { PublicFooter } from "@/components/layout/PublicFooter";
import { FaqSection } from "@/modules/faq/components/FaqSection";
import { activitiesFaq, activitiesFaqEn } from "@/modules/faq/data/faqContent";
import { ActivityCoverImage } from "@/modules/activities/components/ActivityCoverImage";
import { ActivityShareButton } from "@/modules/activities/components/ActivityShareButton";
import { listPublicActivitiesService } from "@/modules/activities/services/listPublicActivitiesService";
import type { ActivityDifficulty, ActivityListData, ActivityType, ListedActivity } from "@/modules/activities/types/activityList.types";
import { useTranslation } from "@/hooks/useTranslation";
import type { TranslationKey } from "@/lib/i18n/translations";

const PAGE_SIZE = 12;

interface PublicActivitiesPageProps {
  initialResult: ActivityListData | null;
}

interface PublicActivitiesApiResponse {
  success: true;
  data: ActivityListData;
}

export const getServerSideProps: GetServerSideProps<PublicActivitiesPageProps> = async () => {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "");
  if (!apiUrl) return { props: { initialResult: null } };

  try {
    const response = await axios.get<PublicActivitiesApiResponse>(`${apiUrl}/activities/public`, {
      params: { page: 1, limit: PAGE_SIZE },
      timeout: 10_000,
      headers: { Accept: "application/json" },
    });
    return { props: { initialResult: response.data.data } };
  } catch {
    return { props: { initialResult: null } };
  }
};

const activityTypeKeys: Record<ActivityType, TranslationKey> = {
  listening: "activities.type.listening",
  quiz: "activities.type.quiz",
  word_search: "activities.type.wordSearch",
  crossword: "activities.type.crossword",
  cloze: "activities.type.cloze",
  multiple_choice: "activities.type.multipleChoice",
  fill_in_the_blank: "activities.type.fillBlank",
  drag_drop: "activities.type.dragDrop",
  sentence_order: "activities.type.sentenceOrder",
  board_game: "activities.type.boardGame",
  roulette: "activities.type.roulette",
  hangman: "activities.type.hangman",
  memory: "activities.type.memory",
  word_matching: "activities.type.wordMatching",
  sentence_completion: "activities.type.sentenceCompletion",
  fill_in_blanks: "activities.type.fillBlanks",
  mole_hit: "activities.type.moleHit",
};

const supportedActivityTypes: readonly ActivityType[] = [
  "listening",
  "quiz",
  "word_search",
  "crossword",
  "multiple_choice",
  "sentence_order",
  "roulette",
  "hangman",
  "memory",
  "word_matching",
  "sentence_completion",
  "mole_hit",
];

function getActivityName(activity: ListedActivity): string {
  return activity.publishedVersion?.name ?? activity.latestVersion?.name ?? "Atividade";
}

function getPlayHref(activity: ListedActivity): string {
  const slug = encodeURIComponent(activity.slug);
  const routes: Partial<Record<ActivityType, string>> = {
    quiz: "quiz",
    crossword: "crossword",
    memory: "memory",
    listening: "listening",
    multiple_choice: "multiple-choice",
    word_matching: "word-matching",
    sentence_completion: "sentence-completion",
    sentence_order: "sentence-order",
    word_search: "word-search",
    mole_hit: "mole-hit",
    hangman: "hangman",
    roulette: "roulette",
  };
  const route = routes[activity.type];
  return route ? `/activities/${route}/${slug}/play` : "/activities";
}

export default function PublicActivitiesPage({ initialResult }: PublicActivitiesPageProps) {
  const { t, locale } = useTranslation();
  const [result, setResult] = useState<ActivityListData | null>(initialResult);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [selectedType, setSelectedType] = useState<ActivityType | "">("");
  const [selectedDifficulty, setSelectedDifficulty] = useState<ActivityDifficulty | "">("");
  const [filters, setFilters] = useState<{ search?: string; type?: ActivityType; difficulty?: ActivityDifficulty }>({});
  const [loadedPage, setLoadedPage] = useState<number | null>(initialResult ? 1 : null);
  const [errorState, setErrorState] = useState<{ page: number; message: string } | null>(null);
  const loading = loadedPage !== page;
  const error = errorState?.page === page ? errorState.message : "";

  useEffect(() => {
    if (
      page === 1 &&
      Object.keys(filters).length === 0 &&
      initialResult &&
      loadedPage === 1
    ) {
      return;
    }

    let active = true;
    listPublicActivitiesService.execute({ page, limit: PAGE_SIZE, ...filters })
      .then((data) => {
        if (!active) return;
        setResult(data);
        setErrorState(null);
        setLoadedPage(page);
      })
      .catch(() => {
        if (!active) return;
        setErrorState({ page, message: t("activities.public.loadError") });
        setLoadedPage(page);
      });
    return () => { active = false; };
  }, [page, filters, t, initialResult, loadedPage]);

  return (
    <main className="min-h-screen bg-background">
      <Head>
        <title>{t("activities.public.title")} | TimeToLearn</title>
        <meta name="description" content={t("activities.public.description")} />
      </Head>
      <PublicHeader />
      <section className="mx-auto w-full px-5 py-12 sm:px-8 lg:px-10">
        <div className="mx-auto flex max-w-4xl flex-col items-center gap-4 text-center">
          <div>
            <p className="text-xs font-bold uppercase tracking-[.18em] text-accent">{t("activities.public.eyebrow")}</p>
            <h1 className="mt-2 text-3xl font-extrabold text-dark sm:text-4xl">{t("activities.public.title")}</h1>
            <p className="mt-3 text-sm leading-6 text-muted">{t("activities.public.description")}</p>
          </div>
          <Link href="/" className="inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-primary hover:underline">
            <ArrowLeft size={16} aria-hidden="true" /> {t("activities.public.backHome")}
          </Link>
        </div>

        <form
          onSubmit={(event) => {
            event.preventDefault();
            setPage(1);
            setFilters({
              search: search.trim() || undefined,
              type: selectedType || undefined,
              difficulty: selectedDifficulty || undefined,
            });
          }}
          className="mx-auto mt-8 grid max-w-5xl gap-4 rounded-2xl border border-border bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-3"
          aria-label={t("activities.public.filtersTitle")}
        >
          <div className="sm:col-span-2">
            <label htmlFor="public-activity-search" className="mb-1.5 block text-sm font-semibold text-dark">{t("activities.public.searchLabel")}</label>
            <input
              id="public-activity-search"
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={t("activities.public.searchPlaceholder")}
              maxLength={120}
              className="min-h-11 w-full rounded-lg border border-border bg-background px-3 text-sm text-dark outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
            />
          </div>
          <div>
            <label htmlFor="public-activity-type" className="mb-1.5 block text-sm font-semibold text-dark">{t("activities.public.typeLabel")}</label>
            <select
              id="public-activity-type"
              value={selectedType}
              onChange={(event) => setSelectedType(event.target.value as ActivityType | "")}
              className="min-h-11 w-full rounded-lg border border-border bg-background px-3 text-sm text-dark outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
            >
              <option value="">{t("activities.public.allTypes")}</option>
              {Object.entries(activityTypeKeys).filter(([value]) => supportedActivityTypes.includes(value as ActivityType)).map(([value, key]) => (
                <option key={value} value={value}>{t(key)}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="public-activity-difficulty" className="mb-1.5 block text-sm font-semibold text-dark">{t("activities.public.difficultyLabel")}</label>
            <select
              id="public-activity-difficulty"
              value={selectedDifficulty}
              onChange={(event) => setSelectedDifficulty(event.target.value as ActivityDifficulty | "")}
              className="min-h-11 w-full rounded-lg border border-border bg-background px-3 text-sm text-dark outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
            >
              <option value="">{t("activities.public.allDifficulties")}</option>
              <option value="EASY">{t("activities.difficulty.easy")}</option>
              <option value="MEDIUM">{t("activities.difficulty.medium")}</option>
              <option value="HARD">{t("activities.difficulty.hard")}</option>
            </select>
          </div>
          <div className="flex flex-wrap items-end gap-2 sm:col-span-2 lg:col-span-4">
            <button type="submit" className="inline-flex min-h-10 items-center justify-center rounded-lg bg-primary px-5 text-sm font-semibold text-white transition hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring" style={{ color: "var(--primary-foreground)" }}>
              {t("activities.public.applyFilters")}
            </button>
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setSelectedType("");
                setSelectedDifficulty("");
                setFilters({});
                setPage(1);
                if (initialResult) {
                  setResult(initialResult);
                  setLoadedPage(1);
                  setErrorState(null);
                }
              }}
              className="inline-flex min-h-10 items-center justify-center rounded-lg border border-border px-5 text-sm font-semibold text-dark transition hover:bg-background focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
            >
              {t("activities.public.clearFilters")}
            </button>
          </div>
        </form>

        <section className="mx-auto mt-8 max-w-5xl" aria-labelledby="activity-categories-title">
          <h2 id="activity-categories-title" className="text-lg font-bold text-dark">
            {locale === "pt-BR" ? "Explore por tipo de atividade" : "Explore by activity type"}
          </h2>
          <nav aria-label={locale === "pt-BR" ? "Categorias de atividades" : "Activity categories"} className="mt-3 flex flex-wrap gap-2">
            {supportedActivityTypes.map((type) => {
              const categorySlugs: Partial<Record<ActivityType, string>> = {
                listening: "listening",
                quiz: "quiz",
                word_search: "word-search",
                crossword: "crossword",
                multiple_choice: "multiple-choice",
                sentence_order: "sentence-order",
                roulette: "roulette",
                hangman: "hangman",
                memory: "memory",
                word_matching: "word-matching",
                sentence_completion: "sentence-completion",
                mole_hit: "mole-hit",
              };
              const slug = categorySlugs[type];
              if (!slug) return null;
              return (
                <Link
                  key={type}
                  href={`/activities/${slug}`}
                  className="inline-flex min-h-10 items-center rounded-full border border-border bg-white px-4 text-sm font-semibold text-primary transition hover:border-primary hover:bg-primary/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
                >
                  {t(activityTypeKeys[type])}
                </Link>
              );
            })}
          </nav>
        </section>

        {loading ? (
          <p role="status" className="mt-10 text-sm text-muted">{t("activities.public.loading")}</p>
        ) : error ? (
          <p role="alert" className="mt-10 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</p>
        ) : result?.items.length ? (
          <>
            <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {result.items.filter((activity) => supportedActivityTypes.includes(activity.type)).map((activity, index) => (
                <article key={activity.slug} className="flex flex-col rounded-2xl border border-border bg-white p-5 shadow-sm">
                  <ActivityCoverImage type={activity.type} coverImageUrl={activity.coverImageUrl} altText={activity.coverAltText ?? getActivityName(activity)} loading={index === 0 ? "eager" : "lazy"} />
                  <p className="mt-4 text-xs font-semibold uppercase tracking-wide text-muted">{t(activityTypeKeys[activity.type])}</p>
                  <h2 className="mt-2 text-lg font-bold text-dark">{getActivityName(activity)}</h2>
                  {activity.latestVersion?.description && <p className="mt-2 line-clamp-3 text-sm leading-6 text-muted">{activity.latestVersion.description}</p>}
                  <Link href={getPlayHref(activity)} className="mt-5 inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-dark px-4 text-sm font-semibold text-white transition hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring" style={{ color: "var(--primary-foreground)" }}>
                    <Gamepad2 size={16} aria-hidden="true" /> {t("activities.public.tryActivity")}
                  </Link>
                  <div className="mt-2">
                    <ActivityShareButton slug={activity.slug} type={activity.type} />
                  </div>
                </article>
              ))}
            </div>
            <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-muted">{t("activities.pageOf").replace("{page}", String(result.pagination.page)).replace("{total}", String(Math.max(1, result.pagination.totalPages)))} · {result.pagination.total === 1 ? t("activities.public.activityCount") : t("activities.public.activitiesCount").replace("{count}", String(result.pagination.total))}</p>
              <div className="flex gap-2">
                <button type="button" onClick={() => setPage((current) => Math.max(1, current - 1))} disabled={page <= 1} className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-border px-4 text-sm font-semibold text-dark disabled:cursor-not-allowed disabled:opacity-40">
                  <ArrowLeft size={16} aria-hidden="true" /> {t("activities.previous")}
                </button>
                <button type="button" onClick={() => setPage((current) => Math.min(result.pagination.totalPages, current + 1))} disabled={page >= result.pagination.totalPages} className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-border px-4 text-sm font-semibold text-dark disabled:cursor-not-allowed disabled:opacity-40">
                  {t("activities.next")} <ArrowRight size={16} aria-hidden="true" />
                </button>
              </div>
            </div>
          </>
        ) : (
          <p className="mt-10 rounded-2xl border border-border bg-white p-8 text-sm text-muted">{t("activities.public.empty")}</p>
        )}
      </section>
      <FaqSection title={t("activities.public.faqTitle")} description={t("activities.public.faqDescription")} items={locale === "en" ? activitiesFaqEn : activitiesFaq} />
      <PublicFooter />
    </main>
  );
}
