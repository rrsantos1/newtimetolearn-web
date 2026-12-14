import * as Yup from "yup";

const optionSchema = Yup.object({
  id: Yup.string().required().max(50),
  text: Yup.string().trim().required("Preencha a alternativa.").max(500),
});

const questionSchema = Yup.object({
  id: Yup.string().required().max(50),
  statement: Yup.string().trim().required("Informe a pergunta.").max(2000),
  options: Yup.array().of(optionSchema).required().min(2).max(4),
  correctOptionId: Yup.string().required("Selecione a resposta correta."),
  explanation: Yup.string().trim().max(2000).default(""),
}).test("correct-option-exists", "Selecione uma alternativa válida.", function (question) {
  if (question?.correctOptionId && question.options?.some((option) => option.id === question.correctOptionId)) return true;
  return this.createError({ path: `${this.path}.correctOptionId`, message: "Selecione uma alternativa válida." });
});

export const createBoardGameSchema = Yup.object({
  name: Yup.string().trim().required("Informe o nome do jogo.").max(120),
  description: Yup.string().trim().required("Informe a descrição do jogo.").max(2000),
  coverMediaAssetId: Yup.string().nullable().default(null),
  coverImageUrl: Yup.string().nullable().default(null),
  coverAltText: Yup.string().nullable().default(null),
  difficulty: Yup.string().oneOf(["EASY", "MEDIUM", "HARD"]).required(),
  content: Yup.object({
    questions: Yup.array().of(questionSchema).required().min(1, "Adicione ao menos uma pergunta.").max(100),
    specialSpaces: Yup.array().of(
      Yup.object({
        id: Yup.string().required(),
        type: Yup.string().oneOf(["advance", "restart", "skip"]).required(),
        steps: Yup.number().integer().min(1).max(5).when("type", {
          is: "advance",
          then: (schema) => schema.required(),
          otherwise: (schema) => schema.optional(),
        }),
      }),
    ).required().length(3),
  }).required(),
});

export type CreateBoardGameFormValues = Yup.InferType<typeof createBoardGameSchema>;
