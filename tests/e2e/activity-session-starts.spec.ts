import { expect, test, type Page } from "@playwright/test";

interface ActivityCase {
  kind: string;
  slug: string;
  pagePath: string;
  activity: Record<string, unknown>;
  session: Record<string, unknown>;
  expectedPlayingText: string;
}

const participantId = "50000000-0000-4000-8000-000000000001";
const expiresAt = "2026-12-10T21:00:00.000Z";

const baseActivity = (slug: string, type: string, name: string, content: Record<string, unknown>) => ({
  slug,
  type,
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
    name,
    description: "Atividade usada na cobertura E2E de sessões.",
    difficulty: "EASY",
    status: "PUBLISHED",
    revision: 1,
    content,
    generatedData: {},
    submittedAt: null,
    publishedAt: "2026-12-10T10:00:00.000Z",
    reviewFeedback: null,
  },
});

const cases: ActivityCase[] = [
  {
    kind: "hangman",
    slug: "hangman-session-e2e",
    pagePath: "hangman",
    activity: baseActivity("hangman-session-e2e", "hangman", "Forca E2E", {
      words: [{ id: "550e8400-e29b-41d4-a716-446655440000", word: "GATO", clue: "Animal doméstico" }],
    }),
    session: {
      sessionToken: "hangman-session-token-e2e",
      wordIndex: 0,
      totalWords: 1,
      word: { id: "word-1", clue: "Animal doméstico", imageUrl: null, imageAlt: "", masked: ["_", "_", "_", "_"] },
      usedLetters: [],
      mistakes: 0,
      totalMistakes: 6,
      solvedWords: 0,
      status: "ACTIVE",
    },
    expectedPlayingText: "Animal doméstico",
  },
  {
    kind: "mole-hit",
    slug: "mole-hit-session-e2e",
    pagePath: "mole-hit",
    activity: baseActivity("mole-hit-session-e2e", "mole_hit", "Acerta a Toupeira E2E", {
      holeCount: 6,
      correctOptions: ["GATO", "CÃO"],
      incorrectOptions: ["CARRO", "CASA"],
    }),
    session: {
      sessionToken: "mole-hit-session-token-e2e",
      holeCount: 6,
      totalEvents: 2,
      event: { eventId: "event-1", option: "GATO", holeIndex: 0 },
      visibleMs: 10000,
      spawnMs: 1000,
      hits: 0,
      misses: 0,
    },
    expectedPlayingText: "GATO",
  },
  {
    kind: "word-search",
    slug: "word-search-session-e2e",
    pagePath: "word-search",
    activity: baseActivity("word-search-session-e2e", "word_search", "Caça-palavras E2E", {
      words: ["GATO", "CASA", "BOLA"],
    }),
    session: {
      sessionToken: "word-search-session-token-e2e",
      expiresAt,
      grid: [["G", "A", "T", "O"]],
      words: ["GATO"],
      foundWords: [],
      totalWords: 1,
      status: "ACTIVE",
    },
    expectedPlayingText: "GATO",
  },
  {
    kind: "listening",
    slug: "listening-session-e2e",
    pagePath: "listening",
    activity: baseActivity("listening-session-e2e", "listening", "Compreensão oral E2E", {
      language: "pt-BR",
      instructions: "Ouça e complete a lacuna.",
      passages: [{
        id: "passage-1",
        title: "Texto curto",
        text: "O gato dorme.",
        blanks: [{ id: "blank-1", startOffset: 2, endOffset: 6, expectedAnswer: "gato", alternatives: [], grammarCategory: null }],
        audio: { storageKey: "e2e/listening.mp3", publicUrl: null, disclosure: null, status: "READY", model: null, voice: null, textHash: null, durationSeconds: 2, sizeBytes: 100 },
      }],
    }),
    session: { sessionToken: "listening-session-token-e2e", expiresAt, totalBlanks: 1 },
    expectedPlayingText: "O",
  },
  {
    kind: "quiz",
    slug: "quiz-session-e2e",
    pagePath: "quiz",
    activity: baseActivity("quiz-session-e2e", "quiz", "Quiz E2E", {
      questions: [{
        id: "question-1",
        statement: "Qual é a capital do Brasil?",
        images: [],
        options: [{ id: "option-1", text: "Brasília" }, { id: "option-2", text: "São Paulo" }, { id: "option-3", text: "Rio de Janeiro" }],
        correctOptionId: "option-1",
        explanation: "Brasília é a capital federal.",
      }],
    }),
    session: { sessionToken: "quiz-session-token-e2e", expiresAt, versionNumber: 1, totalItems: 1 },
    expectedPlayingText: "Qual é a capital do Brasil?",
  },
  {
    kind: "multiple-choice",
    slug: "multiple-choice-session-e2e",
    pagePath: "multiple-choice",
    activity: baseActivity("multiple-choice-session-e2e", "multiple_choice", "Múltipla escolha E2E", {
      pairs: [
        { id: "mc-1", source: { type: "text", value: "Um" }, target: { type: "text", value: "1" } },
        { id: "mc-2", source: { type: "text", value: "Dois" }, target: { type: "text", value: "2" } },
        { id: "mc-3", source: { type: "text", value: "Três" }, target: { type: "text", value: "3" } },
      ],
    }),
    session: { sessionToken: "multiple-choice-session-token-e2e", expiresAt, versionNumber: 1, totalItems: 3 },
    expectedPlayingText: "Um",
  },
  {
    kind: "word-matching",
    slug: "word-matching-session-e2e",
    pagePath: "word-matching",
    activity: baseActivity("word-matching-session-e2e", "word_matching", "Associação de palavras E2E", {
      pairs: [
        { id: "wm-1", source: { type: "text", value: "Gato" }, target: { type: "text", value: "Cat" } },
        { id: "wm-2", source: { type: "text", value: "Cão" }, target: { type: "text", value: "Dog" } },
        { id: "wm-3", source: { type: "text", value: "Pássaro" }, target: { type: "text", value: "Bird" } },
      ],
    }),
    session: {
      sessionToken: "word-matching-session-token-e2e",
      expiresAt,
      versionNumber: 1,
      totalItems: 3,
      executionItems: {
        sources: [
          { key: "text:gato", id: "source-gato" },
          { key: "text:cão", id: "source-cao" },
          { key: "text:pássaro", id: "source-passaro" },
        ],
        targets: [
          { key: "text:cat", id: "target-cat" },
          { key: "text:dog", id: "target-dog" },
          { key: "text:bird", id: "target-bird" },
        ],
      },
    },
    expectedPlayingText: "Gato",
  },
  {
    kind: "sentence-completion",
    slug: "sentence-completion-session-e2e",
    pagePath: "sentence-completion",
    activity: baseActivity("sentence-completion-session-e2e", "sentence_completion", "Complete a frase E2E", {
      words: [{ id: "word-sun", text: "sol" }],
      sentences: [{ id: "sentence-1", text: "O {{blank-1}} brilha.", blanks: [{ id: "blank-1", expectedWordId: "word-sun" }] }],
    }),
    session: { sessionToken: "sentence-completion-session-token-e2e", expiresAt, versionNumber: 1, totalItems: 1 },
    expectedPlayingText: "brilha",
  },
  {
    kind: "sentence-order",
    slug: "sentence-order-session-e2e",
    pagePath: "sentence-order",
    activity: baseActivity("sentence-order-session-e2e", "sentence_order", "Ordene a frase E2E", {
      sentences: [{ id: "sentence-1", words: [{ id: "word-1", text: "O" }, { id: "word-2", text: "sol" }] }],
    }),
    session: { sessionToken: "sentence-order-session-token-e2e", expiresAt, versionNumber: 1, totalItems: 2 },
    expectedPlayingText: "sol",
  },
];

async function mockActivityAndSession(page: Page, activityCase: ActivityCase): Promise<{ getStartCount: () => number }> {
  let startCount = 0;
  await page.addInitScript((id: string) => {
    window.localStorage.setItem("timetolearn:anonymous-activity-participant", JSON.stringify({
      participantId: id,
      studentName: "Aluno E2E",
    }));
  }, participantId);

  await page.route("**/activities/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const pathname = url.pathname;
    const slug = activityCase.slug;

    if (request.method() === "GET" && pathname.includes(slug) && pathname.endsWith("/ranking")) {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true, data: { ranking: [] } }),
      });
      return;
    }

    if (request.method() === "GET" && (pathname.endsWith(`/activities/public/${slug}`) || pathname.endsWith(`/activities/${slug}`))) {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true, data: activityCase.activity }),
      });
      return;
    }

    if (request.method() === "POST" && pathname.endsWith(`/activities/${slug}/${activityCase.kind}/session`)) {
      startCount += 1;
      const payload = request.postDataJSON() as { participantId?: string; studentName?: string };
      expect(payload.participantId).toBe(participantId);
      expect(payload.studentName).toBe("Aluno E2E");
      await route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify({ success: true, data: { ...activityCase.session, sessionToken: activityCase.session.sessionToken } }),
      });
      return;
    }

    await route.fallback();
  });

  return { getStartCount: () => startCount };
}

for (const activityCase of cases) {
  test(`${activityCase.kind} starts a server-backed session for an anonymous participant`, async ({ page }) => {
    const { getStartCount } = await mockActivityAndSession(page, activityCase);

    await page.goto(`/pt-BR/activities/${activityCase.pagePath}/${activityCase.slug}/play`);
    await page.getByLabel("Seu nome para o ranking").fill("Aluno E2E");

    const startButton = page.getByRole("button", { name: /Iniciar|Começar/ }).last();
    await expect(startButton).toBeEnabled();
    await startButton.click();

    await expect(page.getByText(activityCase.expectedPlayingText, { exact: false }).first()).toBeVisible();
    expect(getStartCount()).toBe(1);
  });
}
