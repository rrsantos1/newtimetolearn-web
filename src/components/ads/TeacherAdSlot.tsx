import { useEffect, useSyncExternalStore } from "react";
import { useTranslation } from "@/hooks/useTranslation";
import { getAdsConsent, subscribeAdsConsent } from "@/lib/adsConsent";

interface TeacherAdSlotProps {
  placement: "teacher-top" | "teacher-bottom" | "student-top" | "student-bottom" | "public-home-bottom";
}

declare global {
  interface Window {
    adsbygoogle?: unknown[];
  }
}

export function TeacherAdSlot({ placement }: TeacherAdSlotProps) {
  const { t } = useTranslation();
  const consent = useSyncExternalStore(subscribeAdsConsent, getAdsConsent, () => null);
  const clientId = process.env.NEXT_PUBLIC_ADSENSE_CLIENT_ID;
  const adSlots = {
    "teacher-top": process.env.NEXT_PUBLIC_ADSENSE_SLOT_TEACHER_TOP,
    "teacher-bottom": process.env.NEXT_PUBLIC_ADSENSE_SLOT_TEACHER_BOTTOM,
    "student-top": process.env.NEXT_PUBLIC_ADSENSE_SLOT_STUDENT_TOP,
    "student-bottom": process.env.NEXT_PUBLIC_ADSENSE_SLOT_STUDENT_BOTTOM,
    "public-home-bottom": process.env.NEXT_PUBLIC_ADSENSE_SLOT_PUBLIC_HOME_BOTTOM,
  } as const;
  const adSlot = adSlots[placement];
  const isAdActive = Boolean(consent === "accepted" && clientId && adSlot);

  useEffect(() => {
    if (!isAdActive) return;
    try {
      window.adsbygoogle = window.adsbygoogle ?? [];
      window.adsbygoogle.push({});
    } catch {
      // Ad availability must not interrupt navigation.
    }
  }, [isAdActive, adSlot]);

  return (
    <div
      data-ad-provider="adsense"
      data-ad-placement={placement}
      data-ad-state={isAdActive ? "active" : "placeholder"}
      aria-label={t("common.adLabel")}
      role="complementary"
      className="my-6 flex min-h-24 w-full items-center justify-center overflow-hidden rounded-lg border border-dashed border-slate-300 bg-slate-50 px-4 py-5 text-center text-sm text-slate-500 md:min-h-28 dark:border-slate-700 dark:bg-slate-900/40 dark:text-slate-400"
    >
      {isAdActive && clientId && adSlot ? (
        <ins
          className="adsbygoogle block min-h-24 w-full"
          style={{ display: "block" }}
          data-ad-client={clientId}
          data-ad-slot={adSlot}
          data-ad-format="auto"
          data-full-width-responsive="true"
        />
      ) : (
        <span>{t("common.adPlaceholder")}</span>
      )}
    </div>
  );
}
