import { useSyncExternalStore } from "react";
import { useRouter } from "next/router";
import { Cookie } from "lucide-react";

const STORAGE_KEY = "timetolearn_cookie_notice_v1";
const CHANGE_EVENT = "timetolearn-cookie-notice-change";

function subscribeToCookieNotice(onStoreChange: () => void): () => void {
  window.addEventListener("storage", onStoreChange);
  window.addEventListener(CHANGE_EVENT, onStoreChange);

  return () => {
    window.removeEventListener("storage", onStoreChange);
    window.removeEventListener(CHANGE_EVENT, onStoreChange);
  };
}

function getCookieNoticeSnapshot(): boolean {
  return window.localStorage.getItem(STORAGE_KEY) !== "acknowledged";
}

function getServerSnapshot(): boolean {
  return false;
}

export function CookieNotice() {
  const { locale } = useRouter();
  const visible = useSyncExternalStore(
    subscribeToCookieNotice,
    getCookieNoticeSnapshot,
    getServerSnapshot,
  );
  const isEnglish = locale === "en";

  function acknowledge(): void {
    window.localStorage.setItem(STORAGE_KEY, "acknowledged");
    window.dispatchEvent(new Event(CHANGE_EVENT));
  }

  if (!visible) return null;

  return (
    <aside
      aria-label={isEnglish ? "Cookie information" : "Informações sobre cookies"}
      className="fixed inset-x-3 bottom-3 z-[100] mx-auto max-w-3xl rounded-2xl border border-slate-200 bg-white p-4 shadow-2xl sm:inset-x-6 sm:bottom-5 sm:p-5"
      role="region"
    >
      <div className="flex items-start gap-3">
        <span className="mt-0.5 rounded-xl bg-blue-50 p-2 text-blue-800" aria-hidden="true">
          <Cookie size={20} />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-bold text-slate-900">
            {isEnglish ? "We use essential cookies" : "Utilizamos cookies essenciais"}
          </h2>
          <p className="mt-1 text-xs leading-5 text-slate-600 sm:text-sm">
            {isEnglish
              ? "TimeToLearn uses a secure, HttpOnly cookie only to keep your sign-in active and renew your authentication session for up to 12 hours. It is not used for advertising or tracking."
              : "O TimeToLearn utiliza um cookie seguro (HttpOnly) exclusivamente para manter seu acesso ativo e renovar sua sessão de autenticação por até 12 horas. Esse cookie não é utilizado para publicidade ou rastreamento."}
          </p>
          <button
            type="button"
            onClick={acknowledge}
            className="mt-3 inline-flex min-h-10 items-center justify-center rounded-lg bg-primary px-5 text-sm font-semibold text-white transition hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
          >
            {isEnglish ? "Got it" : "Entendi"}
          </button>
        </div>
      </div>
    </aside>
  );
}
