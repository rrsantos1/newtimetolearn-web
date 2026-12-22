import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, RefreshCw, Search, X } from "lucide-react";
import axios from "axios";
import { adminUserService, type AdminUser } from "@/modules/users/services/adminUserService";
import { useTranslation } from "@/hooks/useTranslation";

const PAGE_SIZE = 20;

function formatDate(value: string | null, locale: string): string {
  if (!value) return "—";
  return new Intl.DateTimeFormat(locale === "en" ? "en-US" : "pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date(value));
}

function getStatusLabel(user: AdminUser, t: ReturnType<typeof useTranslation>["t"]): string {
  if (user.status === "ACTIVE") return t("adminUsers.active");
  if (user.status === "BLOCKED") return t("adminUsers.blocked");
  if (user.status === "PENDING_VERIFICATION") return t("adminUsers.pending");
  return user.status;
}

export function AdminUsersTable() {
  const { t, locale } = useTranslation();
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<AdminUser[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const [searchInput, setSearchInput] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");

  useEffect(() => {
    let active = true;
    adminUserService.list(page, PAGE_SIZE, appliedSearch)
      .then((result) => {
        if (!active) return;
        setItems(result.items);
        setTotal(result.total);
        setError("");
      })
      .catch((requestError: unknown) => {
        if (!active) return;
        const message = axios.isAxiosError(requestError)
          ? (requestError.response?.data as { error?: { message?: string } } | undefined)?.error?.message
          : undefined;
        setError(message ?? t("adminUsers.loadError"));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [page, refreshKey, appliedSearch, t]);

  useEffect(() => {
    const nextSearch = searchInput.trim();
    if (nextSearch === appliedSearch) return;

    const timeoutId = window.setTimeout(() => {
      setPage(1);
      setAppliedSearch(nextSearch);
    }, 350);

    return () => window.clearTimeout(timeoutId);
  }, [searchInput, appliedSearch]);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div className="mt-5 border-t border-border pt-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-semibold text-dark">
          {t("adminUsers.total")}: {total}
        </p>
        <button
          type="button"
          onClick={() => { setLoading(true); setRefreshKey((value) => value + 1); }}
          disabled={loading}
          className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-border px-3 text-xs font-semibold text-dark hover:bg-background disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
        >
          <RefreshCw size={14} aria-hidden="true" />
          {t("adminUsers.refresh")}
        </button>
      </div>

      <form
        className="mb-4 flex flex-col gap-2 sm:flex-row"
        role="search"
        onSubmit={(event) => {
          event.preventDefault();
          setLoading(true);
          setPage(1);
          setAppliedSearch(searchInput.trim());
          setRefreshKey((value) => value + 1);
        }}
      >
        <label htmlFor="admin-users-search" className="sr-only">
          {t("adminUsers.search")}
        </label>
        <div className="relative min-w-0 flex-1">
          <Search size={17} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input
            id="admin-users-search"
            type="search"
            value={searchInput}
            onChange={(event) => {
              setSearchInput(event.target.value);
              setLoading(true);
            }}
            placeholder={t("adminUsers.searchPlaceholder")}
            maxLength={100}
            className="min-h-10 w-full rounded-lg border border-border bg-surface py-2 pl-10 pr-3 text-sm text-dark outline-none placeholder:text-muted focus:border-focus-ring focus:ring-2 focus:ring-focus-ring/20"
          />
        </div>
        <div className="flex gap-2">
          <button
            type="submit"
            disabled={loading}
            className="inline-flex min-h-10 flex-1 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-hover disabled:opacity-50 sm:flex-none"
          >
            <Search size={15} aria-hidden="true" />
            {t("adminUsers.search")}
          </button>
          {appliedSearch && (
            <button
              type="button"
              onClick={() => {
                setSearchInput("");
                setAppliedSearch("");
                setPage(1);
                setLoading(true);
                setRefreshKey((value) => value + 1);
              }}
              disabled={loading}
              className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-border px-3 text-sm font-semibold text-dark hover:bg-background disabled:opacity-50"
            >
              <X size={15} aria-hidden="true" />
              {t("adminUsers.clearSearch")}
            </button>
          )}
        </div>
      </form>

      {loading ? (
        <p className="py-6 text-center text-sm text-muted" role="status">{t("adminUsers.loading")}</p>
      ) : error ? (
        <p className="py-6 text-center text-sm text-red-600" role="alert">{error}</p>
      ) : items.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted">{t("adminUsers.empty")}</p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border">
          <table className="w-full min-w-[1050px] border-collapse text-left text-xs">
            <thead className="bg-background text-muted">
              <tr>
                {[
                  "name", "username", "created", "lastLogin", "role",
                  "status", "subscription", "presence",
                ].map((column) => (
                  <th key={column} scope="col" className="whitespace-nowrap px-3 py-3 font-semibold">
                    {t(`adminUsers.${column}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {items.map((user) => (
                <tr key={user.id} className="bg-surface hover:bg-background/60">
                  <td className="px-3 py-3 font-semibold text-dark">{user.name}</td>
                  <td className="px-3 py-3 text-muted">{user.username ?? "—"}</td>
                  <td className="whitespace-nowrap px-3 py-3 text-muted">{formatDate(user.createdAt, locale)}</td>
                  <td className="whitespace-nowrap px-3 py-3 text-muted">{formatDate(user.lastLoginAt, locale)}</td>
                  <td className="px-3 py-3 text-muted">{user.role}</td>
                  <td className="px-3 py-3">
                    <span className={`inline-flex rounded-full px-2 py-1 font-semibold ${user.status === "ACTIVE" ? "bg-emerald-50 text-emerald-700" : user.status === "BLOCKED" ? "bg-red-50 text-red-700" : "bg-amber-50 text-amber-800"}`}>
                      {getStatusLabel(user, t)}
                    </span>
                  </td>
                  <td className="px-3 py-3">
                    <span className={user.hasSubscription ? "font-semibold text-emerald-700" : "text-muted"}>
                      {user.hasSubscription ? t("adminUsers.yes") : t("adminUsers.no")}
                    </span>
                  </td>
                  <td className="px-3 py-3">
                    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                      <span className={`size-2 rounded-full ${user.isOnline ? "bg-emerald-500" : "bg-gray-400"}`} aria-hidden="true" />
                      {user.isOnline ? t("adminUsers.online") : t("adminUsers.offline")}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-muted">
          {total === 0 ? "0" : (page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, total)} {t("adminUsers.of")} {total}
        </p>
        <nav aria-label={t("adminUsers.pagination")} className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => { setLoading(true); setPage((current) => Math.max(1, current - 1)); }}
            disabled={page <= 1 || loading}
            aria-label={t("adminUsers.previous")}
            className="inline-flex size-9 items-center justify-center rounded-lg border border-border text-dark hover:bg-background disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
          >
            <ChevronLeft size={16} aria-hidden="true" />
          </button>
          <span className="text-xs tabular-nums text-muted">{page} / {totalPages}</span>
          <button
            type="button"
            onClick={() => { setLoading(true); setPage((current) => Math.min(totalPages, current + 1)); }}
            disabled={page >= totalPages || loading}
            aria-label={t("adminUsers.next")}
            className="inline-flex size-9 items-center justify-center rounded-lg border border-border text-dark hover:bg-background disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
          >
            <ChevronRight size={16} aria-hidden="true" />
          </button>
        </nav>
      </div>
    </div>
  );
}
