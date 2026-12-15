import { useSyncExternalStore } from "react";
import { useRouter } from "next/router";
import Link from "next/link";
import { Cookie } from "lucide-react";
import { getAdsConsent, saveAdsConsent, subscribeAdsConsent } from "@/lib/adsConsent";

export function CookieNotice() {
  const { locale } = useRouter();
  const consent = useSyncExternalStore(subscribeAdsConsent, getAdsConsent, () => null);
  const isEnglish = locale === "en";

  if (consent !== null) return null;

  return (
    <aside
      aria-label={isEnglish ? "Cookie and advertising preferences" : "Preferências de cookies e publicidade"}
      className="fixed inset-x-3 bottom-3 z-[100] mx-auto max-w-3xl rounded-2xl border border-slate-200 bg-white p-4 shadow-2xl sm:inset-x-6 sm:bottom-5 sm:p-5"
      role="region"
    >
      <div className="flex items-start gap-3">
        <span className="mt-0.5 rounded-xl bg-blue-50 p-2 text-blue-800" aria-hidden="true">
          <Cookie size={20} />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-bold text-slate-900">
            {isEnglish ? "Cookies and advertising" : "Cookies e publicidade"}
          </h2>
          <p className="mt-1 text-xs leading-5 text-slate-600 sm:text-sm">
            {isEnglish
              ? "TimeToLearn uses essential cookies to maintain your secure session. With your permission, Google AdSense may also use cookies and similar technologies to display and measure ads. You can accept or refuse advertising cookies; essential authentication cookies remain active."
              : "O TimeToLearn utiliza cookies essenciais para manter sua sessão segura. Com sua autorização, o Google AdSense também poderá utilizar cookies e tecnologias semelhantes para exibir e medir anúncios. Você pode aceitar ou recusar os cookies de publicidade; os cookies essenciais de autenticação continuam ativos."}
            {" "}
            <Link href="/privacy" className="font-semibold text-blue-800 underline underline-offset-2">
              {isEnglish ? "Read the Privacy Policy" : "Consulte a Política de Privacidade"}
            </Link>
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={() => saveAdsConsent("accepted")} className="inline-flex min-h-10 items-center justify-center rounded-lg bg-primary px-4 text-sm font-semibold text-white transition hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700">
              {isEnglish ? "Accept advertising cookies" : "Aceitar cookies de publicidade"}
            </button>
            <button type="button" onClick={() => saveAdsConsent("rejected")} className="inline-flex min-h-10 items-center justify-center rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 transition hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700">
              {isEnglish ? "Reject" : "Recusar"}
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
}
