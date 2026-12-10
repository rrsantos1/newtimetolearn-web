import { expect, test } from "@playwright/test";

const activity = {
  slug: "memory-e2e",
  type: "memory",
  version: {
    name: "Memória E2E",
    description: "Atividade usada nos testes automatizados.",
    content: { pairCount: 1 },
  },
};

const firstCardId = "10000000-0000-4000-8000-000000000001";
const secondCardId = "10000000-0000-4000-8000-000000000002";
const sessionToken = "test-memory-session-token-123456789";

test.describe("public memory activity", () => {
  test.beforeEach(async ({ page }) => {
    await page.route("**/activities/public/memory-e2e", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true, data: activity }),
      });
    });

    await page.route("**/activities/memory-e2e/ranking", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true, data: { ranking: [] } }),
      });
    });
  });

  test("loads the ready screen and asks for an anonymous participant name", async ({ page }) => {
    await page.goto("/pt-BR/activities/memory/memory-e2e/play");

    await expect(page.getByRole("heading", { name: "Memória E2E" }).first()).toBeVisible();
    await expect(page.getByRole("heading", { name: "Preparado para o desafio?" })).toBeVisible();
    await expect(page.getByText("Quantidade de pares")).toBeVisible();
    await expect(page.getByRole("button", { name: "Iniciar atividade" })).toBeDisabled();
    await expect(page.getByLabel("Seu nome para o ranking")).toBeVisible();
  });

  test("validates card matches and records the score through the server session", async ({ page }) => {
    let flipRequests = 0;
    let finishRequests = 0;
    let legacyAttemptRequests = 0;

    await page.route("**/activities/memory-e2e/memory/session", async (route) => {
      const payload = route.request().postDataJSON() as { participantId?: string; studentName?: string };
      expect(payload.participantId).toBeTruthy();
      expect(payload.studentName).toBe("Aluno Teste");
      await route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          data: {
            sessionToken,
            totalPairs: 1,
            expiresAt: new Date(Date.now() + 60_000).toISOString(),
            cards: [
              { cardId: firstCardId, item: { type: "text", value: "Hello" } },
              { cardId: secondCardId, item: { type: "text", value: "Hello" } },
            ],
          },
        }),
      });
    });

    await page.route("**/activities/memory-e2e/memory/session/*/flip", async (route) => {
      flipRequests += 1;
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          data: flipRequests === 1
            ? { awaitingSecond: true, matched: false, matchedCardIds: [], matchedPairs: 0, totalPairs: 1, wrongAttempts: 0 }
            : { awaitingSecond: false, matched: true, matchedCardIds: [firstCardId, secondCardId], matchedPairs: 1, totalPairs: 1, wrongAttempts: 0 },
        }),
      });
    });

    await page.route("**/activities/memory-e2e/memory/session/*/finish", async (route) => {
      finishRequests += 1;
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          data: {
            attempt: {
              id: "attempt-e2e",
              score: 1000,
              accuracyPoints: 100,
              totalPairs: 1,
              matchedPairs: 1,
              wrongAttempts: 0,
              penaltyPoints: 0,
              createdAt: new Date().toISOString(),
            },
            ranking: [],
            isInRanking: false,
          },
        }),
      });
    });

    await page.route("**/activities/memory-e2e/memory/attempts", async (route) => {
      legacyAttemptRequests += 1;
      await route.fulfill({ status: 500, body: "Legacy endpoint must not be used." });
    });

    await page.goto("/pt-BR/activities/memory/memory-e2e/play");
    await page.getByLabel("Seu nome para o ranking").fill("Aluno Teste");
    await page.getByRole("button", { name: "Iniciar atividade" }).click();

    const hiddenCards = page.getByRole("button", { name: "Revelar carta" });
    await expect(hiddenCards).toHaveCount(2);
    await hiddenCards.nth(0).click();
    await hiddenCards.nth(0).click();

    await expect(page.getByRole("heading", { name: "Resultado final" })).toBeVisible();
    await expect(page.getByText("1000/1000")).toBeVisible();
    expect(flipRequests).toBe(2);
    expect(finishRequests).toBe(1);
    expect(legacyAttemptRequests).toBe(0);
  });
});
