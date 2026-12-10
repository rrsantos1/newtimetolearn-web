import { expect, test } from "@playwright/test";

const slug = "crossword-session-e2e";
const participantId = "40000000-0000-4000-8000-000000000001";
const sessionToken = "crossword-session-token-12345678901234567890";

const activity = {
  slug,
  type: "crossword",
  status: "PUBLISHED",
  visibility: "PUBLIC",
  coverMediaAssetId: null,
  coverImageUrl: null,
  coverAltText: null,
  executionCount: 0,
  createdAt: "2026-12-10T10:00:00.000Z",
  updatedAt: "2026-12-10T10:00:00.000Z",
  isOwner: false,
  version: {
    versionNumber: 1,
    name: "Cruzadinha E2E",
    description: "Validação de sessão server-side.",
    difficulty: "EASY",
    status: "PUBLISHED",
    revision: 1,
    content: { words: [{ clue: "Um animal doméstico" }] },
    generatedData: {
      grid: [["", "", ""]],
      clues: [{
        number: 1,
        clue: "Um animal doméstico",
        direction: "across",
        row: 0,
        col: 0,
        length: 3,
      }],
    },
    submittedAt: null,
    publishedAt: "2026-12-10T10:00:00.000Z",
    reviewFeedback: null,
  },
};

test("public Crossword uses a server session and never submits to the legacy endpoint", async ({ page }) => {
  let startRequests = 0;
  let finishRequests = 0;
  let legacyAttemptRequests = 0;

  await page.addInitScript((id: string) => {
    window.localStorage.setItem("timetolearn:anonymous-activity-participant", JSON.stringify({
      participantId: id,
      studentName: "Aluno Crossword",
    }));
  }, participantId);

  await page.route(`**/activities/public/${slug}`, async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ success: true, data: activity }),
    });
  });

  await page.route(`**/activities/${slug}/ranking`, async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ success: true, data: { ranking: [] } }),
    });
  });

  await page.route(`**/activities/${slug}/crossword/session`, async (route) => {
    startRequests += 1;
    const payload = route.request().postDataJSON() as {
      participantId?: string;
      studentName?: string;
    };
    expect(payload.participantId).toBe(participantId);
    expect(payload.studentName).toBe("Aluno Crossword");
    await route.fulfill({
      status: 201,
      contentType: "application/json",
      body: JSON.stringify({
        success: true,
        data: {
          sessionToken,
          expiresAt: new Date(Date.now() + 60_000).toISOString(),
          grid: [["", "", ""]],
          clues: [{
            number: 1,
            clue: "Um animal doméstico",
            direction: "across",
            row: 0,
            col: 0,
            length: 3,
          }],
        },
      }),
    });
  });

  await page.route(`**/activities/${slug}/crossword/session/*/finish`, async (route) => {
    finishRequests += 1;
    const payload = route.request().postDataJSON() as {
      participantId?: string;
      answers: Array<{ number: number; direction: string; answer: string }>;
    };
    expect(payload.participantId).toBe(participantId);
    expect(payload.answers).toEqual([{ number: 1, direction: "across", answer: "" }]);
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        success: true,
        data: {
          attempt: {
            id: "crossword-attempt-e2e",
            score: 0,
            accuracyPoints: 0,
            totalWords: 1,
            wordsFound: [],
            createdAt: new Date().toISOString(),
          },
          review: [{
            number: 1,
            direction: "across",
            answer: "",
            isCorrect: false,
          }],
          ranking: [],
          isInRanking: false,
        },
      }),
    });
  });

  await page.route(`**/activities/${slug}/attempts`, async (route) => {
    legacyAttemptRequests += 1;
    await route.fulfill({ status: 500, body: "Legacy Crossword endpoint must not be used." });
  });

  await page.goto(`/pt-BR/activities/crossword/${slug}/play`);
  await expect(page.getByRole("heading", { name: "Cruzadinha E2E" }).first()).toBeVisible();
  await page.getByLabel("Seu nome para o ranking").fill("Aluno Crossword");
  const startButton = page.getByRole("button", { name: "Iniciar atividade" });
  await expect(startButton).toBeEnabled();
  await startButton.click();

  await page.getByRole("button", { name: "Conferir respostas" }).click();
  await expect(page.getByText(/\\d+\\/1000 pontos/)).toBeVisible();

  expect(startRequests).toBe(1);
  expect(finishRequests).toBe(1);
  expect(legacyAttemptRequests).toBe(0);
});
