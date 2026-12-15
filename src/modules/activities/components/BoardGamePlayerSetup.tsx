import { useState } from "react";
import type { BoardGameCharacterId } from "@/modules/activities/services/boardGameSessionService";
import type { TranslationKey } from "@/lib/i18n/translations";
import { useTranslation } from "@/hooks/useTranslation";

export interface BoardGamePlayerSelection {
  id: string;
  name: string;
  characterId: BoardGameCharacterId;
  icon: string;
  color: string;
}

interface BoardGamePlayerSetupProps {
  onStart: (players: BoardGamePlayerSelection[]) => void;
  isStarting?: boolean;
}

const CHARACTERS = [
  { id: "top-hat", name: "Cartola", icon: "🎩", color: "#263238" },
  { id: "car", name: "Carro", icon: "🚗", color: "#D32F2F" },
  { id: "ship", name: "Navio", icon: "🚢", color: "#1565C0" },
  { id: "dog", name: "Cachorro", icon: "🐕", color: "#8D6E63" },
  { id: "cat", name: "Gato", icon: "🐈", color: "#7E57C2" },
  { id: "rocket", name: "Foguete", icon: "🚀", color: "#00897B" },
  { id: "crown", name: "Coroa", icon: "👑", color: "#F9A825" },
  { id: "dinosaur", name: "Dinossauro", icon: "🦖", color: "#558B2F" },
 ] as const satisfies ReadonlyArray<{ id: BoardGameCharacterId; name: string; icon: string; color: string }>;

interface DraftPlayer {
  id: string;
  name: string;
  characterId: BoardGameCharacterId;
}

export function BoardGamePlayerSetup({
  onStart,
  isStarting = false,
}: Readonly<BoardGamePlayerSetupProps>) {
  const { t } = useTranslation();
  const characterTranslationKeys: Record<BoardGameCharacterId, TranslationKey> = {
    "top-hat": "boardGame.character.topHat",
    car: "boardGame.character.car",
    ship: "boardGame.character.ship",
    dog: "boardGame.character.dog",
    cat: "boardGame.character.cat",
    rocket: "boardGame.character.rocket",
    crown: "boardGame.character.crown",
    dinosaur: "boardGame.character.dinosaur",
  };
  const characters = CHARACTERS.map((character) => ({
    ...character,
    name: t(characterTranslationKeys[character.id]),
  }));
  const [players, setPlayers] = useState<DraftPlayer[]>(() => [
    { id: "player-1", name: t("boardGame.setup.player", { number: 1 }), characterId: CHARACTERS[0].id },
    { id: "player-2", name: t("boardGame.setup.player", { number: 2 }), characterId: CHARACTERS[1].id },
  ]);
  const [error, setError] = useState("");

  function updatePlayer(playerId: string, patch: Partial<DraftPlayer>): void {
    setPlayers((current) => current.map((player) =>
      player.id === playerId ? { ...player, ...patch } : player,
    ));
    setError("");
  }

  function addPlayer(): void {
    if (players.length >= 6) return;
    const available = characters.find((character) =>
      !players.some((player) => player.characterId === character.id),
    );
    if (!available) return;
    setPlayers((current) => [
      ...current,
      {
        id: `player-${current.length + 1}-${Date.now()}`,
        name: t("boardGame.setup.player", { number: current.length + 1 }),
        characterId: available.id,
      },
    ]);
  }

  function removePlayer(playerId: string): void {
    if (players.length <= 2) return;
    setPlayers((current) => current.filter((player) => player.id !== playerId));
  }

  function handleStart(): void {
    const normalizedPlayers = players.map((player) => ({
      ...player,
      name: player.name.trim(),
    }));
    if (normalizedPlayers.some((player) => player.name.length === 0)) {
      setError(t("boardGame.setup.nameRequired"));
      return;
    }
    if (new Set(normalizedPlayers.map((player) => player.characterId)).size !== normalizedPlayers.length) {
      setError(t("boardGame.setup.uniqueCharacters"));
      return;
    }
    const selectedPlayers = normalizedPlayers.map((player) => {
      const character = characters.find((item) => item.id === player.characterId);
      if (!character) throw new Error(t("boardGame.setup.invalidCharacter"));
      return {
        ...player,
        icon: character.icon,
        color: character.color,
      };
    });
    onStart(selectedPlayers);
  }

  return (
    <section aria-labelledby="board-game-player-setup-title" className="mx-auto w-full max-w-3xl rounded-3xl border border-border bg-surface p-5 shadow-sm sm:p-7">
      <div className="mb-6">
        <h2 id="board-game-player-setup-title" className="text-xl font-bold text-dark sm:text-2xl">
          Escolha os jogadores e personagens
        </h2>
        <p className="mt-2 text-sm leading-6 text-muted">
          {t("boardGame.setup.description")}
        </p>
      </div>

      <div className="space-y-4">
        {players.map((player, index) => {
          const selectedCharacter = characters.find((item) => item.id === player.characterId);
          return (
            <fieldset key={player.id} className="rounded-2xl border border-border p-4">
              <legend className="px-2 text-sm font-semibold text-dark">{t("boardGame.setup.player", { number: index + 1 })}</legend>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_auto] sm:items-end">
                <div>
                  <label htmlFor={`player-name-${player.id}`} className="mb-1.5 block text-sm font-medium text-dark">
                    Nome
                  </label>
                  <input
                    id={`player-name-${player.id}`}
                    value={player.name}
                    maxLength={40}
                    onChange={(event) => updatePlayer(player.id, { name: event.target.value })}
                    className="min-h-11 w-full rounded-xl border border-border bg-background px-3 text-sm text-dark outline-none focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20"
                    autoComplete="off"
                  />
                </div>
                <div>
                  <label htmlFor={`player-character-${player.id}`} className="mb-1.5 block text-sm font-medium text-dark">
                    Personagem
                  </label>
                  <select
                    id={`player-character-${player.id}`}
                    value={player.characterId}
                    onChange={(event) => {
                      const selectedCharacter = characters.find((character) => character.id === event.target.value);
                      if (selectedCharacter) updatePlayer(player.id, { characterId: selectedCharacter.id });
                    }}
                    className="min-h-11 w-full rounded-xl border border-border bg-background px-3 text-sm text-dark outline-none focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20"
                  >
                    {characters.map((character) => {
                      const usedByAnother = players.some((other) =>
                        other.id !== player.id && other.characterId === character.id,
                      );
                      return (
                        <option key={character.id} value={character.id} disabled={usedByAnother}>
                          {character.icon} {character.name}
                        </option>
                      );
                    })}
                  </select>
                </div>
                <div className="flex items-center gap-3">
                  <span
                    aria-label={selectedCharacter?.name ?? t("boardGame.setup.selectedCharacter")}
                    className="flex size-11 shrink-0 items-center justify-center rounded-full text-2xl shadow-sm"
                    style={{ backgroundColor: selectedCharacter?.color ?? "#64748b" }}
                  >
                    {selectedCharacter?.icon}
                  </span>
                  {players.length > 2 && (
                    <button
                      type="button"
                      onClick={() => removePlayer(player.id)}
                      className="min-h-11 rounded-xl px-3 text-sm font-medium text-red-600 hover:bg-red-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
                      aria-label={t("boardGame.setup.removePlayer", { number: index + 1 })}
                    >
                      Remover
                    </button>
                  )}
                </div>
              </div>
            </fieldset>
          );
        })}
      </div>

      {players.length < 6 && (
        <button
          type="button"
          onClick={addPlayer}
          className="mt-4 min-h-11 rounded-xl border border-dashed border-primary px-4 py-2 text-sm font-semibold text-primary hover:bg-primary/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
        >
          + {t("boardGame.setup.addPlayer")}
        </button>
      )}

      {error && <p role="alert" className="mt-4 text-sm font-medium text-red-600">{error}</p>}

      <button
        type="button"
        onClick={handleStart}
        disabled={isStarting}
        className="mt-6 flex min-h-12 w-full items-center justify-center rounded-xl bg-primary px-5 py-3 text-sm font-bold text-white transition hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isStarting ? t("boardGame.setup.preparing") : t("boardGame.setup.start")}
      </button>
    </section>
  );
}
