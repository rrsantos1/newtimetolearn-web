import type { ReactNode } from "react";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { LanguageSwitcher } from "@/components/layout/LanguageSwitcher";
import { LoadingState } from "@/components/ui/LoadingState";
import { AuthenticatedNavigation } from "@/components/layout/AuthenticatedNavigation";
import { LogoutButton } from "@/modules/auth/components/LogoutButton";
import { useAuth } from "@/modules/auth/contexts/AuthContext";
import { useTranslation } from "@/hooks/useTranslation";
import { TeacherAdSlot } from "@/components/ads/TeacherAdSlot";

interface AuthenticatedLayoutProps {
  children: ReactNode;
  title: string;
}

export function AuthenticatedLayout({ children, title }: AuthenticatedLayoutProps) {
  const { user, isAuthenticated, isLoading, sessionError, retrySession } = useAuth();
  const { t } = useTranslation();

  if (isLoading) {
    return <LoadingState label={t("common.verifyingSession")} fullScreen />;
  }

  if (sessionError) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background px-5">
        <section className="w-full max-w-md rounded-2xl border border-border bg-surface p-7 text-center shadow-sm">
          <h1 className="text-xl font-bold text-dark">{t("common.sessionVerifyError")}</h1>
          <p className="mt-3 text-sm leading-6 text-muted">
            {t("common.sessionPreserved")}
          </p>
          <button
            type="button"
            onClick={retrySession}
            className="mt-6 min-h-11 rounded-xl bg-primary px-5 font-semibold text-white transition hover:bg-primary-hover"
          >
            {t("common.retry")}
          </button>
        </section>
      </main>
    );
  }

  if (!isAuthenticated || !user) {
    return <LoadingState label={t("common.redirectingLogin")} fullScreen />;
  }

  const isAdmin = user.roles.includes("ADMIN");
  const shouldShowStudentAds = user.roles.includes("STUDENT") && !user.roles.includes("TEACHER") && !isAdmin;

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-[#315987] bg-[#142b4a]">
        <div className="mx-auto flex w-full flex-col items-stretch justify-center gap-3 px-4 py-3 sm:min-h-[5.5rem] sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:px-8 sm:py-0 lg:px-10">
          <BrandLogo href="/dashboard" />
          <div className="flex w-full flex-wrap items-center justify-end gap-2 sm:w-auto sm:gap-3">
            <LanguageSwitcher />
            {isAdmin && (
              <Link
                href="/admin"
                aria-label={t("common.adminAccess")}
                className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-white px-3 text-xs font-semibold !text-red-600 transition-colors hover:bg-red-600 hover:!text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:text-sm"
              >
                <ShieldCheck size={16} aria-hidden="true" />
                {t("common.administration")}
              </Link>
            )}
            <span className="hidden max-w-48 truncate text-sm font-medium text-white/90 sm:inline">
              {user.name}
            </span>
            <LogoutButton />
          </div>
        </div>
        <div className="border-t border-white/15 bg-white">
          <div className="mx-auto flex min-h-16 w-full items-center px-5 sm:px-8 lg:px-10">
            <AuthenticatedNavigation />
          </div>
        </div>
      </header>

      <main className="mx-auto w-full px-5 py-8 sm:px-8 sm:py-10">
        <h1 className="text-2xl font-bold tracking-tight text-dark sm:text-3xl">{title}</h1>
        {shouldShowStudentAds && <TeacherAdSlot placement="student-top" />}
        <div className="mt-7">{children}</div>
        {shouldShowStudentAds && <TeacherAdSlot placement="student-bottom" />}
      </main>
    </div>
  );
}
