import Link from "next/link";
import { useTranslation } from "@/hooks/useTranslation";

export function PublicFooter() {
  const { t } = useTranslation();

  return (
    <footer className="border-t border-border bg-white">
      <div className="mx-auto flex w-full flex-col gap-2 px-5 py-6 text-sm text-muted sm:flex-row sm:items-center sm:justify-between sm:px-8 lg:px-10">
        <span>© {new Date().getFullYear()} TimeToLearn</span>
        <div className="flex flex-wrap items-center gap-4">
          <Link href="/privacy" className="font-medium text-primary underline-offset-2 hover:underline">
            {t("language.label") === "Language" ? "Privacy Policy" : "Política de Privacidade"}
          </Link>
          <span>{t("footer.tagline")}</span>
        </div>
      </div>
    </footer>
  );
}
