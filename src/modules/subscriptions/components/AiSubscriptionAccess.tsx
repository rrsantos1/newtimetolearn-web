import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { Sparkles } from "lucide-react";
import { useAuth } from "@/modules/auth/contexts/AuthContext";
import { useTranslation } from "@/hooks/useTranslation";
import { teacherSubscriptionService } from "@/modules/subscriptions/services/teacherSubscriptionService";

interface AiSubscriptionAccess { canUseAi: boolean; isCheckingAiAccess: boolean; }

export function useAiSubscriptionAccess(): AiSubscriptionAccess {
  const { user } = useAuth();
  const [canUseAi, setCanUseAi] = useState(false);
  const [isCheckingAiAccess, setIsCheckingAiAccess] = useState(true);
  const isAdmin = user?.roles.includes("ADMIN") === true;
  const isTeacher = user?.roles.includes("TEACHER") === true;

  useEffect(() => {
    let active = true;
    if (isAdmin) { setCanUseAi(true); setIsCheckingAiAccess(false); return () => { active = false; }; }
    if (!isTeacher) { setCanUseAi(false); setIsCheckingAiAccess(false); return () => { active = false; }; }
    setIsCheckingAiAccess(true);
    teacherSubscriptionService.getEntitlements()
      .then((entitlements) => {
        if (active) setCanUseAi(entitlements.subscriptionStatus === "ACTIVE" && entitlements.planCode === "TEACHER_MONTHLY");
      })
      .catch(() => { if (active) setCanUseAi(false); })
      .finally(() => { if (active) setIsCheckingAiAccess(false); });
    return () => { active = false; };
  }, [isAdmin, isTeacher, user?.id]);

  return { canUseAi, isCheckingAiAccess };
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
