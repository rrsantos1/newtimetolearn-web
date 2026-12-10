import type { ChangeEvent } from "react";
import { useTranslation } from "@/hooks/useTranslation";

interface AnonymousParticipantFieldProps {
  value: string;
  onChange: (value: string) => void;
}

export function AnonymousParticipantField({
  value,
  onChange,
}: Readonly<AnonymousParticipantFieldProps>) {
  const { t } = useTranslation();

  function handleChange(event: ChangeEvent<HTMLInputElement>): void {
    onChange(event.target.value);
  }

  return (
    <div className="mt-5">
      <label htmlFor="activity-participant-name" className="mb-1.5 block text-sm font-semibold text-dark">
        {t("activities.participantName")}
      </label>
      <input
        id="activity-participant-name"
        type="text"
        autoComplete="name"
        aria-describedby="activity-participant-name-help"
        maxLength={120}
        value={value}
        onChange={handleChange}
        placeholder={t("activities.participantNamePlaceholder")}
        className="min-h-11 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-dark outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
      />
      <p id="activity-participant-name-help" className="mt-1 text-xs text-muted">{t("activities.participantNameHelp")}</p>
    </div>
  );
}
