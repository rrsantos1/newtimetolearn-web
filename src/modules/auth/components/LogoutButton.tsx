import { LogOut } from "lucide-react";
import { useAuth } from "@/modules/auth/contexts/AuthContext";
import { useTranslation } from "@/hooks/useTranslation";

export function LogoutButton() {
  const { logout } = useAuth();
  const { t } = useTranslation();

  return (
    <button
      type="button"
      onClick={logout}
      className="inline-flex min-h-10 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-white px-3 text-xs font-semibold !text-red-600 transition-colors hover:bg-red-600 hover:!text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:px-4 sm:text-sm"
    >
      <LogOut size={17} aria-hidden="true" />
      {t("auth.logout")}
    </button>
  );
}
