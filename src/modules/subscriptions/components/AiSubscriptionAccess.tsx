import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { Sparkles } from "lucide-react";
import { useAuth } from "@/modules/auth/contexts/AuthContext";
import { useTranslation } from "@/hooks/useTranslation";
import { teacherSubscriptionService } from "@/modules/subscriptions/services/teacherSubscriptionService";

interface AiSubscriptionAccess {
  canUseAi: boolean;
  isCheckingAiAccess: boolean;
}

interface AiAccessResult {
  userId: string | null;
  canUseAi: boolean;
  isLoading: boolean;
}

export function useAiSubscriptionAccess(): AiSubscriptionAccess {
  const { user } = useAuth();
  const [result, setResult] = useState<AiAccessResult>({
    userId: null,
    canUseAi: false,
    isLoading: true,
  });
  const isAdmin = user?.roles.includes("ADMIN") === true;
  const isTeacher = user?.roles.includes("TEACHER") === true;
  const userId = user?.id ?? null;

  useEffect(() => {
    if (!isTeacher || !userId) return;

    let active = true;
    teacherSubscriptionService.getEntitlements()
      .then((entitlements) => {
        if (!active) return;
        setResult({
          userId,
          canUseAi: entitlements.subscriptionStatus === "ACTIVE" && entitlements.planCode === "TEACHER_MONTHLY",
          isLoading: false,
        });
      })
      .catch(() => {
        if (!active) return;
        setResult({ userId, canUseAi: false, isLoading: false });
      });

    return () => {
      active = false;
    };
  }, [isTeacher, userId]);

  if (isAdmin) return { canUseAi: true, isCheckingAiAccess: false };
  if (!isTeacher || !userId) return { canUseAi: false, isCheckingAiAccess: false };

  const resultMatchesUser = result.userId === userId;
  return {
    canUseAi: resultMatchesUser && result.canUseAi,
    isCheckingAiAccess: !resultMatchesUser || result.isLoading,
  };
}

interface AiSubscriptionPromptProps { compact?: boolean; children?: ReactNode; }

export function AiSubscriptionPrompt({ compact = false }: Readonly<AiSubscriptionPromptProps>) {
  const { t } = useTranslation();
  return (
    <div className={`flex flex-col gap-2 rounded-xl border border-primary/25 bg-primary/5 p-4 sm:flex-row sm:items-center sm:justify-between ${compact ? "w-full" : ""}`}>
      <div className="flex items-start gap-3">
        <Sparkles size={19} className="mt-0.5 shrink-0 text-primary" aria-hidden="true" />
        <p className="text-sm leading-6 text-dark">{t("subscription.aiRequired")}</p>
      </div>
      <Link href="/teacher/subscription" className="inline-flex min-h-10 shrink-0 items-center justify-center rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-white hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring" style={{ color: "var(--primary-foreground)" }}>
        {t("subscription.title")}
      </Link>
    </div>
  );
}
