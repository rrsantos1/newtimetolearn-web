import { useEffect, useMemo, useState } from "react";
import axios from "axios";
import { Field, FieldArray, Form, Formik, getIn, useFormikContext } from "formik";
import { Plus, Sparkles, Trash2 } from "lucide-react";
import { AiActivitySuggestionsPanel } from "@/modules/activities/components/AiActivitySuggestionsPanel";
import { ActivityCoverField } from "@/modules/activities/components/ActivityCoverField";
import { createBoardGameSchema } from "@/modules/activities/schemas/createBoardGameSchema";
import type { CreateBoardGameFormValues } from "@/modules/activities/schemas/createBoardGameSchema";

function ScrollToFirstError() {
  const { errors, submitCount, isValidating } = useFormikContext<CreateBoardGameFormValues>();
  const [handledSubmitCount, setHandledSubmitCount] = useState(0);

  useEffect(() => {
    if (submitCount <= handledSubmitCount || isValidating || Object.keys(errors).length === 0) return;

    const timeoutId = window.setTimeout(() => {
      const invalidField = document.querySelector<HTMLElement>('[aria-invalid="true"]');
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
      validationSchema={createBoardGameSchema}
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
                helpers.setFieldError(fieldPath, issue.message);
                void helpers.setFieldTouched(fieldPath, true, false);
              }
            });
            helpers.setStatus("Revise os campos destacados. A API informou detalhes adicionais da validação.");
          } else {
            helpers.setStatus("Não foi possível salvar. Verifique os dados e tente novamente.");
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
              <h2 className="text-lg font-semibold text-dark">Dados do jogo</h2>
              <div className="mt-4 grid gap-4 md:grid-cols-2">
                <div>
                  <label className={labelClass} htmlFor="name">Nome do jogo</label>
                  <Field id="name" name="name" maxLength={120} className={inputClass} aria-invalid={hasError("name")} />
                  {errorText("name") && <p role="alert" className="mt-1 text-xs text-red-600">{errorText("name")}</p>}
                </div>
                <div>
                  <label className={labelClass} htmlFor="difficulty">Dificuldade</label>
                  <Field as="select" id="difficulty" name="difficulty" className={inputClass}>
                    <option value="EASY">Fácil</option>
                    <option value="MEDIUM">Média</option>
                    <option value="HARD">Difícil</option>
                  </Field>
                </div>
              </div>
              <div className="mt-4">
                <label className={labelClass} htmlFor="description">Descrição (opcional)</label>
                <Field as="textarea" id="description" name="description" rows={3} maxLength={2000} className={inputClass} aria-invalid={hasError("description")} />
                {errorText("description") && <p role="alert" className="mt-1 text-xs text-red-600">{errorText("description")}</p>}
              </div>
            </section>

            <ActivityCoverField />

            <section className="rounded-2xl border border-border bg-surface p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-semibold text-dark">Perguntas</h2>
                  <p className="mt-1 text-sm text-muted">Cada pergunta deve ter de 2 a 4 alternativas.</p>
                  <button type="button" onClick={() => setAiOpen(true)} className="mt-3 inline-flex min-h-10 items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2 text-sm font-semibold text-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"><Sparkles size={16} aria-hidden="true" /> Sugerir com IA</button>
                </div>
                <FieldArray name="content.questions">
                  {({ push }) => (
                    <button type="button" onClick={() => push(createQuestion())} disabled={values.content.questions.length >= 100}
                      className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-dark px-4 py-2 text-sm font-semibold text-white disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring">
                      <Plus size={16} aria-hidden="true" /> Adicionar pergunta
                    </button>
                  )}
                </FieldArray>
              </div>
              <div className="mt-5 space-y-5">
                <FieldArray name="content.questions">
                  {({ remove }) => values.content.questions.map((question, questionIndex) => (
                    <article key={question.id} className="rounded-xl border border-border p-4 sm:p-5">
                      <div className="flex items-center justify-between gap-3">
                        <h3 className="font-semibold text-dark">Pergunta {questionIndex + 1}</h3>
                        <button type="button" onClick={() => remove(questionIndex)} disabled={values.content.questions.length <= 1}
                          aria-label={`Remover pergunta ${questionIndex + 1}`}
                          className="inline-flex size-9 items-center justify-center rounded-lg text-red-600 hover:bg-red-50 disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring">
                          <Trash2 size={17} aria-hidden="true" />
                        </button>
                      </div>
                      <label className={`${labelClass} mt-4`} htmlFor={`question-${questionIndex}`}>Enunciado</label>
                      <Field as="textarea" id={`question-${questionIndex}`} name={`content.questions.${questionIndex}.statement`} rows={2} maxLength={2000} className={inputClass} aria-invalid={hasError(`content.questions.${questionIndex}.statement`)} />
                      {errorText(`content.questions.${questionIndex}.statement`) && <p role="alert" className="mt-1 text-xs text-red-600">{errorText(`content.questions.${questionIndex}.statement`)}</p>}
                      <div className="mt-4 space-y-3">
                        <p className={labelClass}>Alternativas — selecione a correta</p>
                        {question.options.map((option, optionIndex) => (
                          <div key={option.id} className="flex items-center gap-2">
                            <input type="radio" name={`correct-${question.id}`} checked={question.correctOptionId === option.id}
                              onChange={() => void setFieldValue(`content.questions.${questionIndex}.correctOptionId`, option.id)}
                              aria-invalid={hasError(`content.questions.${questionIndex}.correctOptionId`)}
                              aria-label={`Marcar alternativa ${optionIndex + 1} como correta`} className="size-4 accent-primary" />
                            <div className="min-w-0 flex-1">
                              <Field name={`content.questions.${questionIndex}.options.${optionIndex}.text`} maxLength={500}
                                aria-invalid={hasError(`content.questions.${questionIndex}.options.${optionIndex}.text`)}
                                aria-label={`Texto da alternativa ${optionIndex + 1}`} className={inputClass} />
                              {errorText(`content.questions.${questionIndex}.options.${optionIndex}.text`) && <p role="alert" className="mt-1 text-xs text-red-600">{errorText(`content.questions.${questionIndex}.options.${optionIndex}.text`)}</p>}
                            </div>
                            <button type="button" onClick={() => {
                              const nextOptions = question.options.filter((item) => item.id !== option.id);
                              void setFieldValue(`content.questions.${questionIndex}.options`, nextOptions);
                              if (question.correctOptionId === option.id) void setFieldValue(`content.questions.${questionIndex}.correctOptionId`, nextOptions[0]?.id ?? "");
                            }} disabled={question.options.length <= 2} aria-label={`Remover alternativa ${optionIndex + 1}`}
                              className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg text-red-600 disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring">
                              <Trash2 size={15} aria-hidden="true" />
                            </button>
                          </div>
                        ))}
                        {question.options.length < 4 && (
                          <button type="button" onClick={() => void setFieldValue("content.questions." + questionIndex + ".options", [...question.options, { id: createId(), text: "" }])}
                            className="inline-flex min-h-9 items-center gap-2 rounded-lg px-2 text-sm font-semibold text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring">
                            <Plus size={15} aria-hidden="true" /> Adicionar alternativa
                          </button>
                        )}
                        {errorText(`content.questions.${questionIndex}.correctOptionId`) && <p role="alert" className="text-xs text-red-600">{errorText(`content.questions.${questionIndex}.correctOptionId`)}</p>}
                      </div>
                      <div className="mt-4">
                        <label className={labelClass} htmlFor={`explanation-${questionIndex}`}>Explicação (opcional)</label>
                        <Field as="textarea" id={`explanation-${questionIndex}`} name={`content.questions.${questionIndex}.explanation`} rows={2} maxLength={2000} className={inputClass} />
                      </div>
                    </article>
                  ))}
                </FieldArray>
              </div>
              {typeof getIn(errors, "content.questions") === "string" && submitCount > 0 && <p role="alert" className="mt-3 text-sm text-red-600">{getIn(errors, "content.questions")}</p>}
            </section>

            <section className="rounded-2xl border border-border bg-surface p-5 sm:p-6">
              <h2 className="text-lg font-semibold text-dark">Casas especiais</h2>
              <p className="mt-1 text-sm text-muted">Todas vêm ativadas por padrão. Desmarque as que não deseja incluir; as casas selecionadas serão posicionadas aleatoriamente.</p>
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
                    ➡️ Avance
                  </label>
                  <p className="mt-1 text-xs text-muted">Avança uma quantidade de casas.</p>
                  {advanceSpace?.type === "advance" && (
                    <>
                      <label className={labelClass} htmlFor="advance-steps">Quantidade de casas</label>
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
                    🔙 Reinício
                  </label>
                  <p className="mt-1 text-xs text-muted">Retorna o jogador ao início.</p>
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
                    ⏭️ Passe
                  </label>
                  <p className="mt-1 text-xs text-muted">Pula a próxima vez do jogador.</p>
                </div>
              </div>
            </section>

            {submitError && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{submitError}</p>}
            {typeof status === "string" && <p role="alert" tabIndex={-1} aria-invalid="true" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{status}</p>}
            <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button type="submit" disabled={isSubmitting}
                className="inline-flex min-h-12 items-center justify-center rounded-xl bg-primary px-6 py-3 text-sm font-semibold text-white disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring">
                {isSubmitting ? "Salvando..." : submitLabel ?? "Salvar rascunho"}
              </button>
            </div>
          </Form>
        );
      }}
    </Formik>
  );
}
