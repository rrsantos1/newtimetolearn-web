import type { ChangeEvent } from "react";

interface AnonymousParticipantFieldProps {
  value: string;
  onChange: (value: string) => void;
}

export function AnonymousParticipantField({
  value,
  onChange,
}: Readonly<AnonymousParticipantFieldProps>) {
  function handleChange(event: ChangeEvent<HTMLInputElement>): void {
    onChange(event.target.value);
  }

  return (
    <div className="mt-5">
      <label htmlFor="activity-participant-name" className="mb-1.5 block text-sm font-semibold text-dark">
        Seu nome para o ranking
      </label>
      <input
        id="activity-participant-name"
        type="text"
        autoComplete="name"
        maxLength={120}
        value={value}
        onChange={handleChange}
        placeholder="Digite seu nome"
        className="min-h-11 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-dark outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
      />
      <p className="mt-1 text-xs text-muted">Seu nome será exibido junto à pontuação no ranking.</p>
    </div>
  );
}
