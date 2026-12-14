import * as Yup from "yup";

const optionSchema = Yup.object({
  id: Yup.string().trim().required().max(50),
  text: Yup.string().trim().required("Preencha a alternativa.").max(500),
});

const questionSchema = Yup.object({
  id: Yup.string().trim().required().max(50),
  statement: Yup.string().trim().required("Informe a pergunta.").max(2000),
  options: Yup.array().of(optionSchema).required().min(2).max(4),
  correctOptionId: Yup.string().required("Selecione a resposta correta."),
  explanation: Yup.string().trim().max(2000).default(""),
})
  .test("correct-option-exists", "Selecione uma alternativa válida.", function (question) {
    if (question?.correctOptionId && question.options?.some((option) => option.id === question.correctOptionId)) return true;
    return this.createError({ path: `${this.path}.correctOptionId`, message: "Selecione uma alternativa válida." });
  })
  .test("unique-option-ids", "Os identificadores das alternativas devem ser únicos.", function (question) {
    const options = question?.options ?? [];
    const ids = options.map((option) => option.id);
    const duplicateIndex = ids.findIndex((id, index) => ids.indexOf(id) !== index);
    return duplicateIndex === -1 || this.createError({
      path: `${this.path}.options.${duplicateIndex}.text`,
      message: "Os identificadores das alternativas devem ser únicos.",
    });
  });

export const createBoardGameSchema = Yup.object({
  name: Yup.string().trim().required("Informe o nome do jogo.").max(120),
  description: Yup.string().trim().max(2000).default(""),
  coverMediaAssetId: Yup.string().uuid("Selecione uma capa válida.").nullable().default(null),
  coverImageUrl: Yup.string().nullable().default(null),
  coverAltText: Yup.string().nullable().default(null),
  difficulty: Yup.string().oneOf(["EASY", "MEDIUM", "HARD"]).required(),
  content: Yup.object({
    questions: Yup.array().of(questionSchema).required().min(1, "Adicione ao menos uma pergunta.").max(100)
      .test("unique-question-ids", "Os identificadores das perguntas devem ser únicos.", function (questions) {
        const ids = (questions ?? []).map((question) => question.id);
        const duplicateIndex = ids.findIndex((id, index) => ids.indexOf(id) !== index);
        return duplicateIndex === -1 || this.createError({
          path: `${this.path}.${duplicateIndex}.statement`,
          message: "Os identificadores das perguntas devem ser únicos.",
        });
      }),
    specialSpaces: Yup.array().of(
      Yup.object({
        id: Yup.string().trim().required().max(50),
        type: Yup.string().oneOf(["advance", "restart", "skip"]).required(),
        steps: Yup.number().integer().min(1).max(5).when("type", {
          is: "advance",
          then: (schema) => schema.required(),
          otherwise: (schema) => schema.optional(),
        }),
      }),
    ).required().length(3)
      .test("unique-special-space-ids", "Os identificadores das casas especiais devem ser únicos.", function (spaces) {
        const ids = (spaces ?? []).map((space) => space.id);
        const duplicateIndex = ids.findIndex((id, index) => ids.indexOf(id) !== index);
        return duplicateIndex === -1 || this.createError({
          path: `${this.path}.${duplicateIndex}.steps`,
          message: "Os identificadores das casas especiais devem ser únicos.",
        });
      })
      .test("one-of-each-special-space", "Inclua uma casa de cada tipo: avançar, reiniciar e passar a vez.", function (spaces) {
        const types = new Set((spaces ?? []).map((space) => space.type));
        return types.size === 3 || this.createError({
          path: `${this.path}.0.steps`,
          message: "Inclua uma casa de cada tipo: avançar, reiniciar e passar a vez.",
        });
      }),
  }).required(),
});

export type CreateBoardGameFormValues = Yup.InferType<typeof createBoardGameSchema>;
