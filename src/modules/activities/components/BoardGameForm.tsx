import { useEffect, useMemo, useState } from "react";
import axios from "axios";
import { Field, FieldArray, Form, Formik, getIn, useFormikContext } from "formik";
import { Plus, Sparkles, Trash2 } from "lucide-react";
import { AiActivitySuggestionsPanel } from "@/modules/activities/components/AiActivitySuggestionsPanel";
import { ActivityCoverField } from "@/modules/activities/components/ActivityCoverField";
import { createBoardGameSchema } from "@/modules/activities/schemas/createBoardGameSchema";
import type { CreateBoardGameFormValues } from "@/modules/activities/schemas/createBoardGameSchema";
import { useTranslation } from "@/hooks/useTranslation";

function ScrollToFirstError() {
  const { errors, submitCount, isValidating } = useFormikContext<CreateBoardGameFormValues>();
  const [handledSubmitCount, setHandledSubmitCount] = useState(0);

  useEffect(() => {
    if (submitCount <= handledSubmitCount || isValidating || Object.keys(errors).length === 0) return;

    const timeoutId = window.setTimeout(() => {
      const invalidField = document.querySelector<HTMLElement>('[aria-invalid="true"], [role="alert"][tabindex="-1"]');
      invalidField?.scrollIntoView({ behavior: "smooth", block: "center" });
      invalidField?.focus({ preventScroll: true });
      setHandledSubmitCount(submitCount);
    }, 0);

    return () => window.clearTimeout(timeoutId);
  }, [errors, handledSubmitCount, isValidating, submitCount]);

  return null;
}

interface BoardGameApiIssue {
  field: string;
  message: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function getApiValidationIssues(error: unknown): BoardGameApiIssue[] {
  if (!axios.isAxiosError(error)) return [];
  const responseData: unknown = error.response?.data;
  if (!isRecord(responseData) || !isRecord(responseData.error)) return [];
  const details: unknown = responseData.error.details;
  if (!Array.isArray(details)) return [];

  return details.flatMap((detail): BoardGameApiIssue[] => {
    if (!isRecord(detail) || typeof detail.field !== "string" || typeof detail.message !== "string") return [];
    return [{ field: detail.field, message: detail.message }];
  });
}

function getFormikFieldPath(field: string): string | null {
  if (field === "content.specialSpaces" || field.startsWith("content.specialSpaces.")) {
    return "content.specialSpaces.0.steps";
  }
  const optionsCollection = field.match(/^(content\.questions\.\d+\.options)$/);
  if (optionsCollection) return `${field}.0.text`;
  if (/^content\.questions\.\d+\.options\.\d+$/.test(field)) return `${field}.text`;
  if (field === "content.questions") return "content.questions.0.statement";
  return field;
}

interface BoardGameFormProps {
  onSubmit: (values: CreateBoardGameFormValues) => Promise<void>;
  submitError?: string;
  initialValues?: CreateBoardGameFormValues;
  submitLabel?: string;
}

function createId(): string {
  return globalThis.crypto.randomUUID();
}

function createQuestion(): CreateBoardGameFormValues["content"]["questions"][number] {
  const firstOptionId = createId();
  return {
    id: createId(),
    statement: "",
    options: [
      { id: firstOptionId, text: "" },
      { id: createId(), text: "" },
    ],
    correctOptionId: firstOptionId,
    explanation: "",
  };
}

const inputClass = "min-h-11 w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-dark outline-none focus:border-primary focus:ring-2 focus:ring-primary/20";
const labelClass = "mb-1.5 block text-sm font-semibold text-dark";

export function BoardGameForm({ onSubmit, submitError, initialValues: suppliedInitialValues, submitLabel }: Readonly<BoardGameFormProps>) {
  const { t, locale } = useTranslation();
  const [aiOpen, setAiOpen] = useState(false);
  const defaultInitialValues = useMemo<CreateBoardGameFormValues>(() => ({
    name: "",
    description: "",
    coverMediaAssetId: null,
    coverImageUrl: null,
    coverAltText: null,
    difficulty: "EASY",
    content: {
      questions: [createQuestion()],
      specialSpaces: [
        { id: createId(), type: "advance", steps: 2 },
        { id: createId(), type: "restart" },
        { id: createId(), type: "skip" },
      ],
    },
  }), []);
  const initialValues = suppliedInitialValues ?? defaultInitialValues;

  return (
    <Formik<CreateBoardGameFormValues>
      initialValues={initialValues}
      enableReinitialize
      validationSchema={createBoardGameSchema(t)}
      onSubmit={async (values, helpers) => {
        helpers.setStatus(undefined);
        try {
          await onSubmit(values);
        } catch (error: unknown) {
          const issues = getApiValidationIssues(error);
          if (issues.length > 0) {
            issues.forEach((issue) => {
              const fieldPath = getFormikFieldPath(issue.field);
              if (fieldPath) {
                helpers.setFieldError(fieldPath, locale === "pt-BR" ? issue.message : t("boardGame.form.apiFieldInvalid"));
                void helpers.setFieldTouched(fieldPath, true, false);
              }
            });
            helpers.setStatus(t("boardGame.form.validationDetails"));
          } else {
            helpers.setStatus(t("boardGame.form.saveError"));
          }
        }
      }}
    >
      {({ values, errors, touched, status, submitCount, isSubmitting, setFieldValue }) => {
        const hasError = (path: string) => Boolean(getIn(errors, path)) && (Boolean(getIn(touched, path)) || submitCount > 0);
        const errorText = (path: string): string | undefined => {
          const value: unknown = getIn(errors, path);
          return typeof value === "string" && hasError(path) ? value : undefined;
        };
        const specialSpaceIndex = (type: "advance" | "restart" | "skip") =>
          values.content.specialSpaces.findIndex((space) => space.type === type);
        const advanceSpace = values.content.specialSpaces.find((space) => space.type === "advance");
        return (
          <Form className="space-y-6" noValidate>
            <ScrollToFirstError />
            <AiActivitySuggestionsPanel activityType="board_game" open={aiOpen} onClose={() => setAiOpen(false)} />
            <section className="rounded-2xl border border-border bg-surface p-5 sm:p-6">
              <h2 className="text-lg font-semibold text-dark">{t("boardGame.form.gameDetails")}</h2>
              <div className="mt-4 grid gap-4 md:grid-cols-2">
                <div>
                  <label className={labelClass} htmlFor="name">{t("boardGame.form.name")}</label>
                  <Field id="name" name="name" maxLength={120} className={inputClass} aria-invalid={hasError("name")} />
                  {errorText("name") && <p role="alert" className="mt-1 text-xs text-red-600">{errorText("name")}</p>}
                </div>
                <div>
                  <label className={labelClass} htmlFor="difficulty">{t("boardGame.form.difficulty")}</label>
                  <Field as="select" id="difficulty" name="difficulty" className={inputClass} aria-invalid={hasError("difficulty")} />
                    <option value="EASY">{t("boardGame.form.easy")}</option>
                    <option value="MEDIUM">{t("boardGame.form.medium")}</option>
                    <option value="HARD">{t("boardGame.form.hard")}</option>
                  </Field>
                  {errorText("difficulty") && <p role="alert" className="mt-1 text-xs text-red-600">{errorText("difficulty")}</p>}
                </div>
              </div>
              <div className="mt-4">
                <label className={labelClass} htmlFor="description">{t("boardGame.form.description")}</label>
                <Field as="textarea" id="description" name="description" rows={3} maxLength={2000} className={inputClass} aria-invalid={hasError("description")} />
                {errorText("description") && <p role="alert" className="mt-1 text-xs text-red-600">{errorText("description")}</p>}
              </div>
            </section>

            <ActivityCoverField />

            <section className="rounded-2xl border border-border bg-surface p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-semibold text-dark">{t("boardGame.form.questions")}</h2>
                  <p className="mt-1 text-sm text-muted">{t("boardGame.form.questionHint")}</p>
                  <button type="button" onClick={() => setAiOpen(true)} className="mt-3 inline-flex min-h-10 items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2 text-sm font-semibold text-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"><Sparkles size={16} aria-hidden="true" /> {t("boardGame.form.suggestWithAi")}</button>
                </div>
                <FieldArray name="content.questions">
                  {({ push }) => (
                    <button type="button" onClick={() => push(createQuestion())} disabled={values.content.questions.length >= 100}
                      className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-dark px-4 py-2 text-sm font-semibold text-white disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring">
                      <Plus size={16} aria-hidden="true" /> {t("boardGame.form.addQuestion")}
                    </button>
                  )}
                </FieldArray>
              </div>
              <div className="mt-5 space-y-5">
                <FieldArray name="content.questions">
                  {({ remove }) => values.content.questions.map((question, questionIndex) => (
                    <article key={question.id} className="rounded-xl border border-border p-4 sm:p-5">
                      <div className="flex items-center justify-between gap-3">
                        <h3 className="font-semibold text-dark">{t("boardGame.form.questionNumber", { number: questionIndex + 1 })}</h3>
                        <button type="button" onClick={() => remove(questionIndex)} disabled={values.content.questions.length <= 1}
                          aria-label={t("boardGame.form.removeQuestion", { number: questionIndex + 1 })}
                          className="inline-flex size-9 items-center justify-center rounded-lg text-red-600 hover:bg-red-50 disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring">
                          <Trash2 size={17} aria-hidden="true" />
                        </button>
                      </div>
                      <label className={`${labelClass} mt-4`} htmlFor={`question-${questionIndex}`}>{t("boardGame.form.statement")}</label>
                      <Field as="textarea" id={`question-${questionIndex}`} name={`content.questions.${questionIndex}.statement`} rows={2} maxLength={2000} className={inputClass} aria-invalid={hasError(`content.questions.${questionIndex}.statement`)} />
                      {errorText(`content.questions.${questionIndex}.statement`) && <p role="alert" className="mt-1 text-xs text-red-600">{errorText(`content.questions.${questionIndex}.statement`)}</p>}
                      <div className="mt-4 space-y-3">
                        <p className={labelClass}>{t("boardGame.form.optionsCorrect")}</p>
                        {question.options.map((option, optionIndex) => (
                          <div key={option.id} className="flex items-center gap-2">
                            <input type="radio" name={`correct-${question.id}`} checked={question.correctOptionId === option.id}
                              onChange={() => void setFieldValue(`content.questions.${questionIndex}.correctOptionId`, option.id)}
                              aria-describedby={hasError(`content.questions.${questionIndex}.correctOptionId`) ? `question-${questionIndex}-correct-option-error` : undefined}
                              aria-label={t("boardGame.form.markCorrect", { number: optionIndex + 1 })} className="size-4 accent-primary" />
                            <div className="min-w-0 flex-1">
                              <Field name={`content.questions.${questionIndex}.options.${optionIndex}.text`} maxLength={500}
                                aria-invalid={hasError(`content.questions.${questionIndex}.options.${optionIndex}.text`)}
                                aria-label={t("boardGame.form.optionText", { number: optionIndex + 1 })} className={inputClass} />
                              {errorText(`content.questions.${questionIndex}.options.${optionIndex}.text`) && <p role="alert" className="mt-1 text-xs text-red-600">{errorText(`content.questions.${questionIndex}.options.${optionIndex}.text`)}</p>}
                            </div>
                            <button type="button" onClick={() => {
                              const nextOptions = question.options.filter((item) => item.id !== option.id);
                              void setFieldValue(`content.questions.${questionIndex}.options`, nextOptions);
                              if (question.correctOptionId === option.id) void setFieldValue(`content.questions.${questionIndex}.correctOptionId`, nextOptions[0]?.id ?? "");
                            }} disabled={question.options.length <= 2} aria-label={t("boardGame.form.removeOption", { number: optionIndex + 1 })}
                              className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg text-red-600 disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring">
                              <Trash2 size={15} aria-hidden="true" />
                            </button>
                          </div>
                        ))}
                        {question.options.length < 4 && (
                          <button type="button" onClick={() => void setFieldValue("content.questions." + questionIndex + ".options", [...question.options, { id: createId(), text: "" }])}
                            className="inline-flex min-h-9 items-center gap-2 rounded-lg px-2 text-sm font-semibold text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring">
                            <Plus size={15} aria-hidden="true" /> {t("boardGame.form.addOption")}
                          </button>
                        )}
                        {errorText(`content.questions.${questionIndex}.correctOptionId`) && <p id={`question-${questionIndex}-correct-option-error`} role="alert" className="text-xs text-red-600">{errorText(`content.questions.${questionIndex}.correctOptionId`)}</p>}
                      </div>
                      <div className="mt-4">
                        <label className={labelClass} htmlFor={`explanation-${questionIndex}`}>{t("boardGame.form.explanation")}</label>
                        <Field as="textarea" id={`explanation-${questionIndex}`} name={`content.questions.${questionIndex}.explanation`} rows={2} maxLength={2000} className={inputClass} aria-invalid={hasError(`content.questions.${questionIndex}.explanation`)} />
                        {errorText(`content.questions.${questionIndex}.explanation`) && <p role="alert" className="mt-1 text-xs text-red-600">{errorText(`content.questions.${questionIndex}.explanation`)}</p>}
                      </div>
                    </article>
                  ))}
                </FieldArray>
              </div>
              {typeof getIn(errors, "content.questions") === "string" && submitCount > 0 && <p role="alert" className="mt-3 text-sm text-red-600">{getIn(errors, "content.questions")}</p>}
            </section>

            <section className="rounded-2xl border border-border bg-surface p-5 sm:p-6">
              <h2 className="text-lg font-semibold text-dark">{t("boardGame.form.specialSpaces")}</h2>
              <p className="mt-1 text-sm text-muted">{t("boardGame.form.specialSpacesHint")}</p>
              <div className="mt-4 grid gap-4 md:grid-cols-3">
                <div className="rounded-xl bg-background p-3">
                  <label className="flex min-h-8 items-center gap-2 text-sm font-semibold text-dark">
                    <input type="checkbox" checked={specialSpaceIndex("advance") >= 0}
                      onChange={(event) => {
                        const index = specialSpaceIndex("advance");
                        if (event.target.checked && index < 0) {
                          void setFieldValue("content.specialSpaces", [...values.content.specialSpaces, { id: createId(), type: "advance", steps: 2 }]);
                        } else if (!event.target.checked && index >= 0) {
                          void setFieldValue("content.specialSpaces", values.content.specialSpaces.filter((space) => space.type !== "advance"));
                        }
                      }} className="size-4 accent-primary" />
                    ➡️ {t("boardGame.form.advance")}
                  </label>
                  <p className="mt-1 text-xs text-muted">{t("boardGame.form.advanceDescription")}</p>
                  {advanceSpace?.type === "advance" && (
                    <>
                      <label className={labelClass} htmlFor="advance-steps">{t("boardGame.form.spaceCount")}</label>
                      <select id="advance-steps" value={advanceSpace.steps}
                        onChange={(event) => {
                          const index = specialSpaceIndex("advance");
                          if (index >= 0) void setFieldValue(`content.specialSpaces.${index}.steps`, Number(event.target.value));
                        }} className={inputClass}>
                        {[1, 2, 3, 4, 5].map((step) => <option key={step} value={step}>{step}</option>)}
                      </select>
                    </>
                  )}
                </div>
                <div className="rounded-xl bg-background p-3">
                  <label className="flex min-h-8 items-center gap-2 text-sm font-semibold text-dark">
                    <input type="checkbox" checked={specialSpaceIndex("restart") >= 0}
                      onChange={(event) => {
                        const index = specialSpaceIndex("restart");
                        if (event.target.checked && index < 0) {
                          void setFieldValue("content.specialSpaces", [...values.content.specialSpaces, { id: createId(), type: "restart" }]);
                        } else if (!event.target.checked && index >= 0) {
                          void setFieldValue("content.specialSpaces", values.content.specialSpaces.filter((space) => space.type !== "restart"));
                        }
                      }} className="size-4 accent-primary" />
                    🔙 {t("boardGame.form.restart")}
                  </label>
                  <p className="mt-1 text-xs text-muted">{t("boardGame.form.restartDescription")}</p>
                </div>
                <div className="rounded-xl bg-background p-3">
                  <label className="flex min-h-8 items-center gap-2 text-sm font-semibold text-dark">
                    <input type="checkbox" checked={specialSpaceIndex("skip") >= 0}
                      onChange={(event) => {
                        const index = specialSpaceIndex("skip");
                        if (event.target.checked && index < 0) {
                          void setFieldValue("content.specialSpaces", [...values.content.specialSpaces, { id: createId(), type: "skip" }]);
                        } else if (!event.target.checked && index >= 0) {
                          void setFieldValue("content.specialSpaces", values.content.specialSpaces.filter((space) => space.type !== "skip"));
                        }
                      }} className="size-4 accent-primary" />
                    ⏭️ {t("boardGame.form.skip")}
                  </label>
                  <p className="mt-1 text-xs text-muted">{t("boardGame.form.skipDescription")}</p>
                </div>
              </div>
            </section>

            {submitError && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{submitError}</p>}
            {typeof status === "string" && <p role="alert" tabIndex={-1} className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{status}</p>}
            <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button type="submit" disabled={isSubmitting}
                className="inline-flex min-h-12 items-center justify-center rounded-xl bg-primary px-6 py-3 text-sm font-semibold text-white disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring">
                {isSubmitting ? t("boardGame.form.saving") : submitLabel ?? t("boardGame.form.saveDraft")}
              </button>
            </div>
          </Form>
        );
      }}
    </Formik>
  );
}
