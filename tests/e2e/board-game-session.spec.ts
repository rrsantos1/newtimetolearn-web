import { expect, test, type Page, type Route } from "@playwright/test";

const slug = "board-game-session-e2e";
const token = "board-game-session-token-e2e";
const playerOneId = "player-one";
const playerTwoId = "player-two";

interface PublicSpace {
  id: string;
  position: number;
  revealed: boolean;
  content?: {
    type: "start" | "finish" | "question" | "advance" | "restart" | "skip";
    statement?: string;
    options?: Array<{ id: string; text: string }>;
  };
}

function createSpaces(questionRevealed: boolean): PublicSpace[] {
  return [
    { id: "start", position: 0, revealed: true, content: { type: "start" } },
    {
      id: "question-1",
      position: 1,
      revealed: questionRevealed,
      ...(questionRevealed
        ? {
            content: {
              type: "question" as const,
              statement: "Qual animal mia?",
              options: [
                { id: "cat", text: "Gato" },
                { id: "dog", text: "Cachorro" },
              ],
            },
          }
        : {}),
    },
    { id: "opaque-space-2", position: 2, revealed: false },
    { id: "opaque-space-3", position: 3, revealed: false },
    { id: "finish", position: 4, revealed: true, content: { type: "finish" } },
  ];
}

function createPlayers(firstPosition: number, secondPosition = 0) {
  return [
    {
      id: playerOneId,
      name: "Jogador 1",
      characterId: "top-hat",
      avatar: "🎩",
      color: "#263238",
      position: firstPosition,
      skipNextTurn: false,
    },
    {
      id: playerTwoId,
      name: "Jogador 2",
      characterId: "car",
      avatar: "🚗",
      color: "#D32F2F",
      position: secondPosition,
      skipNextTurn: false,
    },
  ];
}

function createSessionState(
  firstPosition: number,
  currentPlayerIndex: number,
  phase: "AWAITING_ROLL" | "AWAITING_ANSWER",
  questionRevealed: boolean,
) {
  return {
    sessionId: "session-id",
    expiresAt: "2026-12-14T15:00:00.000Z",
    players: createPlayers(firstPosition),
    currentPlayerIndex,
    phase,
    diceValue: phase === "AWAITING_ANSWER" ? 1 : null,
    revealedSpaceIds: questionRevealed ? ["start", "question-1"] : ["start"],
    spaces: createSpaces(questionRevealed),
    winnerPlayerId: null,
    skippedPlayerIds: [],
  };
}

async function mockBoardGameApi(page: Page): Promise<void> {
  let hasStarted = false;

  await page.route("**/activities/**", async (route: Route) => {
    const request = route.request();
    const pathname = new URL(request.url()).pathname;

    if (request.method() === "GET" && pathname.endsWith(`/activities/${slug}/board-game/info`)) {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          data: {
            slug,
            type: "board_game",
            version: {
              name: "Jogo de tabuleiro E2E",
              description: "Teste de sigilo e revelação das casas.",
              versionNumber: 1,
            },
          },
        }),
      });
      return;
    }

    if (request.method() === "POST" && pathname.endsWith(`/activities/${slug}/board-game/session`)) {
      hasStarted = true;
      await route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          data: {
            sessionToken: token,
            ...createSessionState(0, 0, "AWAITING_ROLL", false),
          },
        }),
      });
      return;
    }

    if (request.method() === "POST" && pathname.endsWith(`/activities/${slug}/board-game/session/${token}/roll`)) {
      expect(hasStarted).toBe(true);
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          data: {
            ...createSessionState(1, 0, "AWAITING_ANSWER", true),
            movementPath: [
              { playerId: playerOneId, position: 1, revealSpaceId: "question-1" },
            ],
          },
        }),
      });
      return;
    }

    if (request.method() === "POST" && pathname.endsWith(`/activities/${slug}/board-game/session/${token}/answer`)) {
      const body = request.postDataJSON() as { optionId?: string };
      expect(body.optionId).toBe("dog");
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          data: {
            ...createSessionState(0, 1, "AWAITING_ROLL", false),
            movementPath: [{ playerId: playerOneId, position: 0 }],
            answerFeedback: {
              isCorrect: false,
              explanation: "A resposta correta é gato.",
            },
          },
        }),
      });
      return;
    }

    await route.fallback();
  });
}

test("keeps house content hidden until arrival and returns the token to its origin after a wrong answer", async ({ page }) => {
  await page.addInitScript(() => {
    window.localStorage.setItem("timetolearn_cookie_notice_v1", "acknowledged");
  });
  await mockBoardGameApi(page);

  await page.goto(`/pt-BR/activities/board-game/${slug}/play`);
  await page.getByRole("button", { name: "Iniciar partida" }).click();

  await expect(page.getByLabel("Casa 2, conteúdo oculto")).toBeVisible();
  await expect(page.getByLabel("Casa 3, conteúdo oculto")).toBeVisible();
  await expect(page.getByText("Qual animal mia?")).toHaveCount(0);

  await page.getByRole("button", { name: "Lançar dado" }).click();
  await expect(page.getByTestId("board-dice-cube")).toBeVisible();

  await expect(
    page.getByRole("region", { name: "Tabuleiro do jogo" }).getByText("Qual animal mia?"),
  ).toBeVisible({ timeout: 5000 });
  await expect(page.getByRole("contentinfo").getByText("Qual animal mia?")).toBeVisible();
  await expect(page.getByLabel("Casa 3, conteúdo oculto")).toBeVisible();

  await page.locator("footer").getByRole("button").filter({ hasText: "Cachorro" }).click();
  await page.getByRole("button", { name: "Confirmar resposta" }).click();

  await expect(page.getByText(/Resposta incorreta\. Você voltou à casa de origem\./)).toBeVisible({ timeout: 5000 });
  await expect(page.getByLabel("Jogador 1, casa 1")).toBeVisible();
  await expect(page.getByLabel("Casa 2, conteúdo oculto")).toBeVisible();
  await expect(page.getByLabel("Casa 3, conteúdo oculto")).toBeVisible();
  await expect(page.getByRole("region", { name: "Tabuleiro do jogo" }).getByText("Qual animal mia?")).toHaveCount(0);
  await expect(page.getByText("A resposta correta é gato.")).toHaveCount(0);
});
