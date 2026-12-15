import { useEffect } from "react";
import { useTranslation } from "@/hooks/useTranslation";

interface TeacherAdSlotProps {
  placement: "teacher-top" | "teacher-bottom" | "student-top" | "student-bottom";
}

declare global {
  interface Window {
    adsbygoogle?: unknown[];
  }
}

export function TeacherAdSlot({ placement }: TeacherAdSlotProps) {
  const { t } = useTranslation();
  const clientId = process.env.NEXT_PUBLIC_ADSENSE_CLIENT_ID;
  const adSlots = {
    "teacher-top": process.env.NEXT_PUBLIC_ADSENSE_SLOT_TEACHER_TOP,
    "teacher-bottom": process.env.NEXT_PUBLIC_ADSENSE_SLOT_TEACHER_BOTTOM,
    "student-top": process.env.NEXT_PUBLIC_ADSENSE_SLOT_STUDENT_TOP,
    "student-bottom": process.env.NEXT_PUBLIC_ADSENSE_SLOT_STUDENT_BOTTOM,
  } as const;
  const adSlot = adSlots[placement];
  const isAdConfigured = Boolean(clientId && adSlot);

  useEffect(() => {
    if (!isAdConfigured) return;

    try {
      window.adsbygoogle = window.adsbygoogle ?? [];
      window.adsbygoogle.push({});
    } catch {
      // A indisponibilidade do AdSense não deve afetar a navegação.
    }
  }, [isAdConfigured, adSlot]);

  return (
    <div
      data-ad-provider="adsense"
      data-ad-placement={placement}
      aria-label={t("common.adLabel")}
      role="complementary"
      className="my-6 flex min-h-24 w-full items-center justify-center overflow-hidden rounded-xl border border-dashed border-border bg-surface/60 px-4 py-5 text-center md:min-h-28"
    >
      {isAdConfigured ? (
        <ins
          className="adsbygoogle block min-h-24 w-full"
          style={{ display: "block" }}
          data-ad-client={clientId}
          data-ad-slot={adSlot}
          data-ad-format="auto"
          data-full-width-responsive="true"
        />
      ) : (
        <span className="text-xs font-medium uppercase tracking-wider text-muted">
          {t("common.adPlaceholder")}
        </span>
      )}
    </div>
  );
}
