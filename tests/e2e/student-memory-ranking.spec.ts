import { expect, test, type Page } from "@playwright/test";

const student = {
  id: "e2e-student-id",
  name: "Aluno de Teste",
  email: "aluno.e2e@example.com",
  roles: ["STUDENT"],
};

const activity = {
  slug: "memory-student-e2e",
  type: "memory",
  version: {
    name: "Memória do Aluno E2E",
    description: "Atividade usada para validar pontuação e ranking.",
    content: { pairCount: 1 },
  },
};

const ranking = [
  {
    position: 1,
    studentName: "Aluno de Teste",
    score: 100,
    createdAt: "2026-11-07T12:00:00.000Z",
  },
];

const firstCardId = "20000000-0000-4000-8000-000000000001";
const secondCardId = "20000000-0000-4000-8000-000000000002";
const sessionToken = "student-memory-session-token-123456789";

async function signInAsStudent(page: Page): Promise<void> {
  await page.route("**/auth/login", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        success: true,
        data: {
          accessToken: "e2e-student-access-token",
          tokenType: "Bearer",
          expiresIn: 3600,
          user: student,
        },
      }),
    });
  });

  await page.route("**/users/me", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        success: true,
        data: {
          ...student,
          status: "ACTIVE",
          emailVerifiedAt: "2026-01-01T10:00:00.000Z",
          createdAt: "2026-01-01T09:00:00.000Z",
        },
      }),
    });
  });

  await page.goto("/pt-BR/login");
  await page.getByLabel("Nome de usuário ou e-mail").fill(student.email);
  await page.getByRole("textbox", { name: "Senha" }).fill("SenhaSegura123!");
  await page.getByRole("button", { name: /^Entrar$/ }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
}

test("student completes a memory activity and receives the server-calculated score and ranking", async ({ page }) => {
  let flipRequests = 0;
  let finishRequests = 0;
  let legacyAttemptRequests = 0;

  await signInAsStudent(page);

  await page.route("**/activities/public/memory-student-e2e", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ success: true, data: activity }),
    });
  });

  await page.route("**/activities/memory-student-e2e/ranking", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ success: true, data: { ranking: [] } }),
    });
  });

  await page.route("**/activities/memory-student-e2e/memory/session", async (route) => {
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

  await page.route("**/activities/memory-student-e2e/memory/session/*/flip", async (route) => {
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

  await page.route("**/activities/memory-student-e2e/memory/session/*/finish", async (route) => {
    finishRequests += 1;
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        success: true,
        data: {
          attempt: {
            id: "e2e-memory-attempt",
            score: 100,
            accuracyPoints: 100,
            totalPairs: 1,
            matchedPairs: 1,
            wrongAttempts: 0,
            penaltyPoints: 0,
            createdAt: "2026-11-07T12:00:00.000Z",
          },
          ranking,
          isInRanking: true,
        },
      }),
    });
  });

  await page.route("**/activities/memory-student-e2e/memory/attempts", async (route) => {
    legacyAttemptRequests += 1;
    await route.fulfill({ status: 500, body: "Legacy client-scored endpoint must not be used." });
  });

  await page.goto("/pt-BR/activities/memory/memory-student-e2e/play");
  await expect(page.getByRole("heading", { name: "Ranking atual — Top 5" })).toBeVisible();

  await page.getByRole("button", { name: "Iniciar atividade" }).click();
  const cards = page.getByRole("button", { name: "Revelar carta" });
  await expect(cards).toHaveCount(2);
  await cards.nth(0).click();
  await page.getByRole("button", { name: "Revelar carta" }).click();

  await expect(page.getByRole("heading", { name: "Resultado final" })).toBeVisible();
  await expect(page.getByText("100/100 pontos")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Ranking atualizado" })).toBeVisible();
  await expect(page.getByRole("listitem").getByText("Aluno de Teste", { exact: true })).toBeVisible();
  await expect(page.getByText("Parabéns! Seu resultado entrou no Top 5!")).toBeVisible();

  expect(flipRequests).toBe(2);
  expect(finishRequests).toBe(1);
  expect(legacyAttemptRequests).toBe(0);
});
