import Link from "next/link";
import { useRouter } from "next/router";
import { useSyncExternalStore } from "react";
import { useTranslation } from "@/hooks/useTranslation";
import { clearAdsConsent, getAdsConsent, subscribeAdsConsent } from "@/lib/adsConsent";

export function PublicFooter() {
  const { t } = useTranslation();
  const { locale } = useRouter();
  const consent = useSyncExternalStore(subscribeAdsConsent, getAdsConsent, () => null);

  return (
    <footer className="border-t border-border bg-white">
      <div className="mx-auto flex w-full flex-col gap-3 px-5 py-6 text-sm text-muted sm:flex-row sm:items-center sm:justify-between sm:px-8 lg:px-10">
        <span>© {new Date().getFullYear()} TimeToLearn</span>
        <div className="flex flex-wrap items-center gap-4">
          <Link href="/privacy" className="font-medium text-primary underline-offset-2 hover:underline">
            {locale === "en" ? "Privacy Policy" : "Política de Privacidade"}
          </Link>
          {consent !== null && (
            <button type="button" onClick={clearAdsConsent} className="font-medium text-primary underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring">
              {locale === "en" ? "Cookie preferences" : "Preferências de cookies"}
            </button>
          )}
          <span>{t("footer.tagline")}</span>
        </div>
      </div>
    </footer>
  );
}
