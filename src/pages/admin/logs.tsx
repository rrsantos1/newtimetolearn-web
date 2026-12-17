import { useEffect, useState } from "react";
import { AlertCircle, ArrowLeft, ChevronLeft, ChevronRight, RefreshCw, Search } from "lucide-react";
import Link from "next/link";
import axios from "axios";
import { RoleBasedLayout } from "@/components/layout/RoleBasedLayout";
import { useTranslation } from "@/hooks/useTranslation";
import {
  systemLogService,
  type SystemLogLevel,
  type SystemLogRecord,
} from "@/modules/system-logs/services/systemLogService";

const PAGE_SIZE = 50;

function getLocalDate(): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const getPart = (type: string): string =>
    parts.find((part) => part.type === type)?.value ?? "";
  return `${getPart("year")}-${getPart("month")}-${getPart("day")}`;
}

function getErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as {
      error?: { message?: string };
      message?: string;
    } | undefined;
    return data?.error?.message ?? data?.message ?? "Não foi possível carregar os logs.";
  }
  return "Não foi possível carregar os logs.";
}

function formatTime(value: string, locale: string): string {
  return new Intl.DateTimeFormat(locale === "en" ? "en-US" : "pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    timeZone: "America/Sao_Paulo",
  }).format(new Date(value));
}

function formatDate(value: string, locale: string): string {
  const [year, month, day] = value.split("-").map(Number);
  return new Intl.DateTimeFormat(locale === "en" ? "en-US" : "pt-BR", {
    dateStyle: "full",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, day)));
}

function getLevelClass(level: SystemLogLevel): string {
  if (level === "ERROR") return "border-red-200 bg-red-50 text-red-700";
  if (level === "WARN") return "border-amber-200 bg-amber-50 text-amber-800";
  return "border-sky-200 bg-sky-50 text-sky-700";
}

function LogDetails({ log }: { log: SystemLogRecord }) {
  const { t } = useTranslation();
  const [expanded, setExpanded] = useState(false);
  const hasDetails = Boolean(
    log.context && Object.keys(log.context).length > 0,
  );

  if (!hasDetails && !log.request_id && !log.user_id) return null;

  return (
    <div className="mt-3">
      <button
        type="button"
        onClick={() => setExpanded((current) => !current)}
        aria-expanded={expanded}
        className="min-h-9 text-xs font-semibold text-primary underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
      >
        {expanded ? t("systemLogs.hideDetails") : t("systemLogs.showDetails")}
      </button>
      {expanded && (
        <div className="mt-2 space-y-2 rounded-lg bg-background p-3 text-xs text-muted">
          {log.request_id && <p><strong>Request ID:</strong> {log.request_id}</p>}
          {log.user_id && <p><strong>User ID:</strong> {log.user_id}</p>}
          {log.context && Object.keys(log.context).length > 0 && (
            <pre className="overflow-x-auto whitespace-pre-wrap break-all">
              {JSON.stringify(log.context, null, 2)}
            </pre>
          )}
        </div>
      )}
    </div>
  );
}

export default function AdminLogsPage() {
  const { t, locale } = useTranslation();
  const [date, setDate] = useState(getLocalDate);
  const [level, setLevel] = useState("");
  const [module, setModule] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [logs, setLogs] = useState<SystemLogRecord[]>([]);
  const [modules, setModules] = useState<string[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    systemLogService.list({
      date,
      level: level ? level as SystemLogLevel : undefined,
      module: module || undefined,
      search: search || undefined,
      page,
      limit: PAGE_SIZE,
    }).then((result) => {
      if (!active) return;
      setLogs(result.items);
      setModules(result.modules);
      setTotal(result.total);
      setError("");
    }).catch((requestError: unknown) => {
      if (active) setError(getErrorMessage(requestError));
    }).finally(() => {
      if (active) setLoading(false);
    });

    return () => {
      active = false;
    };
  }, [date, level, module, search, page, refreshKey]);

  function applySearch(): void {
    setPage(1);
    setSearch(searchInput.trim());
  }

  function changeDate(value: string): void {
    setDate(value);
    setPage(1);
  }

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <RoleBasedLayout
      area="admin"
      allowedRoles={["ADMIN"]}
      title={t("systemLogs.title")}
      description={t("systemLogs.description")}
    >
      <div className="mb-6">
        <Link
          href="/admin"
          className="inline-flex min-h-10 items-center gap-2 text-sm font-medium text-muted hover:text-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
        >
          <ArrowLeft size={16} aria-hidden="true" />
          {t("systemLogs.back")}
        </Link>
      </div>

      <section className="rounded-2xl border border-border bg-surface p-4 shadow-sm sm:p-6">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="flex flex-col gap-1.5 text-sm font-medium text-dark">
            {t("systemLogs.date")}
            <input
              type="date"
              value={date}
              onChange={(event) => changeDate(event.target.value)}
              className="min-h-11 rounded-xl border border-border bg-background px-3 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
            />
          </label>
          <label className="flex flex-col gap-1.5 text-sm font-medium text-dark">
            {t("systemLogs.level")}
            <select
              value={level}
              onChange={(event) => { setLevel(event.target.value); setPage(1); }}
              className="min-h-11 rounded-xl border border-border bg-background px-3 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
            >
              <option value="">{t("systemLogs.allLevels")}</option>
              <option value="INFO">INFO</option>
              <option value="WARN">WARN</option>
              <option value="ERROR">ERROR</option>
            </select>
          </label>
          <label className="flex flex-col gap-1.5 text-sm font-medium text-dark">
            {t("systemLogs.module")}
            <select
              value={module}
              onChange={(event) => { setModule(event.target.value); setPage(1); }}
              className="min-h-11 rounded-xl border border-border bg-background px-3 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
            >
              <option value="">{t("systemLogs.allModules")}</option>
              {modules.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </label>
          <form
            className="flex flex-col gap-1.5 text-sm font-medium text-dark"
            onSubmit={(event) => { event.preventDefault(); applySearch(); }}
          >
            {t("systemLogs.search")}
            <div className="flex min-h-11 overflow-hidden rounded-xl border border-border bg-background focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-focus-ring">
              <input
                type="search"
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                placeholder={t("systemLogs.searchPlaceholder")}
                className="min-w-0 flex-1 bg-transparent px-3 text-sm outline-none"
              />
              <button
                type="submit"
                aria-label={t("systemLogs.search")}
                className="px-3 text-primary hover:bg-primary/10 focus-visible:outline-2 focus-visible:outline-focus-ring"
              >
                <Search size={18} aria-hidden="true" />
              </button>
            </div>
          </form>
        </div>
      </section>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">
          {formatDate(date, locale)} · {t("systemLogs.records", { count: total })}
        </p>
        <button
          type="button"
          onClick={() => { setLoading(true); setRefreshKey((current) => current + 1); }}
          disabled={loading}
          className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-border px-3 text-sm font-semibold text-dark hover:bg-surface disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
        >
          <RefreshCw size={15} aria-hidden="true" className={loading ? "animate-spin" : undefined} />
          {t("systemLogs.refresh")}
        </button>
      </div>

      {error && (
        <p role="alert" className="mt-4 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          <AlertCircle size={18} aria-hidden="true" />{error}
        </p>
      )}

      <section className="mt-4 space-y-3" aria-live="polite">
        {loading ? (
          <p className="rounded-xl border border-border bg-surface p-6 text-center text-sm text-muted">{t("systemLogs.loading")}</p>
        ) : logs.length === 0 ? (
          <p className="rounded-xl border border-border bg-surface p-8 text-center text-sm text-muted">{t("systemLogs.empty")}</p>
        ) : logs.map((log) => (
          <article key={log.id} className="rounded-2xl border border-border bg-surface p-4 shadow-sm sm:p-5">
            <div className="flex flex-wrap items-center gap-2">
              <span className={`rounded-full border px-2.5 py-1 text-[11px] font-bold tracking-wide ${getLevelClass(log.level)}`}>
                {log.level}
              </span>
              <span className="rounded-full bg-background px-2.5 py-1 text-xs font-semibold text-muted">{log.module}</span>
              <time className="ml-auto text-xs tabular-nums text-muted">{formatTime(log.created_at, locale)}</time>
            </div>
            <p className="mt-3 break-words text-sm font-semibold leading-6 text-dark">{log.message}</p>
            <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted">
              {log.method && <span>{log.method}</span>}
              {log.route && <span className="break-all">{log.route}</span>}
              {log.status_code && <span>HTTP {log.status_code}</span>}
            </div>
            <LogDetails log={log} />
          </article>
        ))}
      </section>

      {!loading && total > 0 && (
        <nav aria-label={t("systemLogs.pagination")} className="mt-6 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setPage((current) => Math.max(1, current - 1))}
            disabled={page <= 1}
            className="inline-flex min-h-10 items-center gap-1 rounded-lg border border-border px-3 text-sm font-semibold text-dark disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
          >
            <ChevronLeft size={16} aria-hidden="true" />{t("systemLogs.previous")}
          </button>
          <span className="text-sm tabular-nums text-muted">{t("systemLogs.page", { page, total: totalPages })}</span>
          <button
            type="button"
            onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
            disabled={page >= totalPages}
            className="inline-flex min-h-10 items-center gap-1 rounded-lg border border-border px-3 text-sm font-semibold text-dark disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
          >
            {t("systemLogs.next")}<ChevronRight size={16} aria-hidden="true" />
          </button>
        </nav>
      )}
    </RoleBasedLayout>
  );
}
