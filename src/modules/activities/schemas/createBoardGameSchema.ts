import * as Yup from "yup";
import type { TranslationKey } from "@/lib/i18n/translations";

export function createBoardGameSchema(t: (key: TranslationKey) => string) {
const optionSchema = Yup.object({
  id: Yup.string().trim().required().max(50),
  text: Yup.string().trim().required(t("boardGame.validation.optionRequired")).max(500, t("boardGame.validation.optionMax")),
});

const questionSchema = Yup.object({
  id: Yup.string().trim().required().max(50),
  statement: Yup.string().trim().required(t("boardGame.validation.questionRequired")).max(2000, t("boardGame.validation.questionMax")),
  options: Yup.array().of(optionSchema).required().min(2, t("boardGame.validation.optionMin")).max(4, t("boardGame.validation.optionMax")),
  correctOptionId: Yup.string().required(t("boardGame.validation.correctRequired")),
  explanation: Yup.string().trim().max(2000, t("boardGame.validation.explanationMax")).default(""),
})
  .test("correct-option-exists", t("boardGame.validation.correctInvalid"), function (question) {
    if (question?.correctOptionId && question.options?.some((option) => option.id === question.correctOptionId)) return true;
    return this.createError({ path: `${this.path}.correctOptionId`, message: t("boardGame.validation.correctInvalid") });
  })
  .test("unique-option-ids", t("boardGame.validation.optionIdsUnique"), function (question) {
    const options = question?.options ?? [];
    const ids = options.map((option) => option.id);
    const duplicateIndex = ids.findIndex((id, index) => ids.indexOf(id) !== index);
    return duplicateIndex === -1 || this.createError({
      path: `${this.path}.options.${duplicateIndex}.text`,
      message: t("boardGame.validation.optionIdsUnique"),
    });
  });

const schema = Yup.object({
  name: Yup.string().trim().required(t("boardGame.validation.nameRequired")).max(120, t("boardGame.validation.nameMax")),
  description: Yup.string().trim().max(2000, t("boardGame.validation.descriptionMax")).default(""),
  coverMediaAssetId: Yup.string().uuid(t("boardGame.validation.coverInvalid")).nullable().default(null),
  coverImageUrl: Yup.string().nullable().default(null),
  coverAltText: Yup.string().nullable().default(null),
  difficulty: Yup.string().oneOf(["EASY", "MEDIUM", "HARD"], t("boardGame.validation.difficultyInvalid")).required(),
  content: Yup.object({
    questions: Yup.array().of(questionSchema).required().min(1, t("boardGame.validation.minimumQuestions")).max(100, t("boardGame.validation.questionsMax"))
      .test("unique-question-ids", t("boardGame.validation.questionIdsUnique"), function (questions) {
        const ids = (questions ?? []).map((question) => question.id);
        const duplicateIndex = ids.findIndex((id, index) => ids.indexOf(id) !== index);
        return duplicateIndex === -1 || this.createError({
          path: `${this.path}.${duplicateIndex}.statement`,
          message: t("boardGame.validation.questionIdsUnique"),
        });
      }),
    specialSpaces: Yup.array().of(
      Yup.object({
        id: Yup.string().trim().required().max(50),
        type: Yup.string().oneOf(["advance", "restart", "skip"]).required(),
        steps: Yup.number().integer(t("boardGame.validation.integer")).min(1, t("boardGame.validation.stepsMin")).max(5, t("boardGame.validation.stepsMax")).when("type", {
          is: "advance",
          then: (schema) => schema.required(),
          otherwise: (schema) => schema.optional(),
        }),
      }),
    ).required().max(3, t("boardGame.validation.specialSpacesMax"))
      .test("unique-special-space-ids", t("boardGame.validation.specialIdsUnique"), function (spaces) {
        const ids = (spaces ?? []).map((space) => space.id);
        const duplicateIndex = ids.findIndex((id, index) => ids.indexOf(id) !== index);
        return duplicateIndex === -1 || this.createError({
          path: `${this.path}.${duplicateIndex}.steps`,
          message: t("boardGame.validation.specialIdsUnique"),
        });
      })
,
  }).required(),
});
return schema;
}

export type CreateBoardGameFormValues = Yup.InferType<ReturnType<typeof createBoardGameSchema>>;
