import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "@/hooks/useTranslation";
import { translateValidationMessage } from "@/modules/activities/components/LocalizedErrorMessage";
import { ActivityCoverField } from "@/modules/activities/components/ActivityCoverField";
import { MemoryItemEditor } from "@/modules/activities/components/MemoryForm";
import { Field, FieldArray, Form, Formik, getIn, useFormikContext } from "formik";
import { Plus, Sparkles, Trash2 } from "lucide-react";
import { AiActivitySuggestionsPanel } from "@/modules/activities/components/AiActivitySuggestionsPanel";
import type {
  CreateSentenceCompletionFormValues,
  CreateWordMatchingFormValues,
  DragDropBaseValues,
  SentencePartValue,
} from "@/modules/activities/schemas/createDragDropSchemas";
import {
  createDragDropId,
  createSentenceCompletionSchema,
  createWordMatchingSchema,
} from "@/modules/activities/schemas/createDragDropSchemas";

interface CommonProps<T> {
  onSubmit: (values: T) => Promise<void>;
  submitError?: string;
  initialValues?: T;
  submitLabel?: string;
}

const inputClass = "min-h-11 w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-dark focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20";
const passageTextClass = `${inputClass} min-h-52 resize-y leading-7`;
const labelClass = "mb-2 block text-sm font-medium text-dark";

function ScrollToFirstError() {
  const { errors, submitCount, isValidating } = useFormikContext<
    CreateWordMatchingFormValues | CreateSentenceCompletionFormValues
  >();
  const [handledSubmitCount, setHandledSubmitCount] = useState(0);

  useEffect(() => {
    if (submitCount <= handledSubmitCount || isValidating || Object.keys(errors).length === 0) return;

    const timeoutId = window.setTimeout(() => {
      const invalidField = document.querySelector<HTMLElement>(
        'input[aria-invalid="true"], textarea[aria-invalid="true"], select[aria-invalid="true"]',
      );
      const errorSummary = document.getElementById("drag-drop-validation-summary");
      const target = invalidField ?? errorSummary ?? document.querySelector<HTMLElement>('[name="name"]');
      target?.scrollIntoView({ behavior: "smooth", block: "center" });
      target?.focus({ preventScroll: true });
      setHandledSubmitCount(submitCount);
    }, 0);

    return () => window.clearTimeout(timeoutId);
  }, [errors, handledSubmitCount, isValidating, submitCount]);

  return null;
}

function ValidationErrorSummary() {
  const { t } = useTranslation();
  const { errors, submitCount, isValidating } = useFormikContext<
    CreateWordMatchingFormValues | CreateSentenceCompletionFormValues
  >();

  function collectMessages(value: unknown): string[] {
    if (typeof value === "string") return [value];
    if (Array.isArray(value)) return value.flatMap(collectMessages);
    if (value !== null && typeof value === "object") {
      return Object.values(value).flatMap(collectMessages);
    }
    return [];
  }

  const messages = collectMessages(errors);
  if (submitCount === 0 || isValidating || messages.length === 0) return null;

  return (
    <section id="drag-drop-validation-summary" role="alert" tabIndex={-1} aria-labelledby="validation-summary-title" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-400">
      <h2 id="validation-summary-title" className="font-semibold">{t("activity.form.validationSummaryTitle")}</h2>
      <ul className="mt-2 list-disc space-y-1 pl-5">
        {[...new Set(messages)].map((message, index) => <li key={`${message}-${index}`}>{message}</li>)}
      </ul>
    </section>
  );
}

function ActivityDetailsFields() {
  const { t, locale } = useTranslation();
  const { errors, touched, submitCount } = useFormikContext<DragDropBaseValues>();
  return (
    <section className="rounded-2xl border border-border bg-surface p-5 shadow-sm sm:p-7">
      <h2 className="text-lg font-semibold text-dark">{t("activity.form.info")}</h2>
      <div className="mt-5 grid gap-5">
        <div>
          <label htmlFor="name" className={labelClass}>{t("activity.form.title")} *</label>
          <Field id="name" name="name" maxLength={120} className={inputClass} aria-required="true" aria-invalid={Boolean(getIn(errors, "name") && submitCount > 0)} />
          {getIn(errors, "name") && submitCount > 0 ? <p role="alert" className="mt-1 text-sm text-red-600">{translateValidationMessage(String(getIn(errors, "name")), locale)}</p> : <p className="mt-1 text-xs text-muted">{t("activity.form.required")}</p>}
        </div>
        <div>
          <label htmlFor="description" className={labelClass}>{t("activity.form.instructions")}</label>
          <Field as="textarea" id="description" name="description" rows={3} maxLength={2000} className={inputClass} aria-invalid={Boolean(getIn(errors, "description") && (getIn(touched, "description") || submitCount > 0))} />
          {getIn(errors, "description") && (getIn(touched, "description") || submitCount > 0) && <p role="alert" className="mt-1 text-sm text-red-600">{translateValidationMessage(String(getIn(errors, "description")), locale)}</p>}
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="difficulty" className={labelClass}>{t("activity.form.difficulty")}</label>
            <Field as="select" id="difficulty" name="difficulty" className={inputClass} aria-invalid={Boolean(getIn(errors, "difficulty") && (getIn(touched, "difficulty") || submitCount > 0))}>
              <option value="EASY">{t("activity.form.easy")}</option><option value="MEDIUM">{t("activity.form.medium")}</option><option value="HARD">{t("activity.form.hard")}</option>
            </Field>
            {getIn(errors, "difficulty") && (getIn(touched, "difficulty") || submitCount > 0) && <p role="alert" className="mt-1 text-sm text-red-600">{translateValidationMessage(String(getIn(errors, "difficulty")), locale)}</p>}
          </div>
        </div>
      </div>
    </section>
  );
}

export function WordMatchingForm({ onSubmit, submitError, initialValues: suppliedInitialValues, submitLabel, activityMode = "word_matching" }: Readonly<CommonProps<CreateWordMatchingFormValues> & { activityMode?: "word_matching" | "multiple_choice" }>) {
  const { t, locale } = useTranslation();
  const effectiveSubmitLabel = submitLabel ?? t("activity.form.saveDraft");
  const [aiOpen, setAiOpen] = useState(false);
  const defaultInitialValues = useMemo<CreateWordMatchingFormValues>(() => ({
    name: "", description: "", difficulty: "EASY",
    content: { pairs: Array.from({ length: 3 }, () => ({ id: createDragDropId("pair"), source: { type: "text", value: "" }, target: { type: "text", value: "" } })) },
  }), []);

  const initialValues = suppliedInitialValues ?? defaultInitialValues;
  return (
    <Formik enableReinitialize initialValues={initialValues} validationSchema={createWordMatchingSchema} onSubmit={onSubmit}>
      {({ values, errors, touched, submitCount, isSubmitting, setFieldValue }) => (
        <Form noValidate className="space-y-6">
          <ScrollToFirstError />
          <ActivityCoverField />
          <ValidationErrorSummary />
          <AiActivitySuggestionsPanel activityType="word_matching" open={aiOpen} onClose={() => setAiOpen(false)} />
          <ActivityDetailsFields />
          <section className="rounded-2xl border border-border bg-surface p-5 shadow-sm sm:p-7">
            <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
              <div><h2 className="text-lg font-semibold text-dark">{activityMode === "multiple_choice" ? t("activity.form.multipleChoiceMatchingTitle") : t("activity.form.pairs")}</h2><p className="mt-1 text-sm text-muted">{activityMode === "multiple_choice" ? t("activity.form.multipleChoiceMatchingDescription") : t("activity.form.wordMatchingDescription")}</p></div>
              <button type="button" onClick={() => setAiOpen(true)} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-sm font-semibold text-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"><Sparkles size={16} aria-hidden="true" /> {t("activity.form.createWithAi")}</button>
              <span className="rounded-full bg-background px-3 py-1 text-sm font-semibold text-dark">{values.content.pairs.length}/50</span>
            </div>
            <FieldArray name="content.pairs">
              {({ push, remove }) => (
                <div className="space-y-4">
                  {values.content.pairs.map((pair, index) => (
                    <fieldset key={pair.id} className="grid gap-4 rounded-xl border border-border p-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
                      <legend className="px-1 text-sm font-semibold text-dark">{activityMode === "multiple_choice" ? `${t("activity.form.questionNumber")} ${index + 1}` : `${t("activity.form.pairNumber")} ${index + 1}`}</legend>
                      <div>
                        <MemoryItemEditor
                          name={`content-pairs-${index}-source`}
                          title={activityMode === "multiple_choice" ? `${t("activity.form.presentedItem")} *` : `${t("activity.form.wordSource")} *`}
                          value={pair.source}
                          invalid={Boolean(getIn(errors, `content.pairs.${index}.source`) && (getIn(touched, `content.pairs.${index}.source`) || submitCount > 0))}
                          onChange={(item) => void setFieldValue(`content.pairs.${index}.source`, item)}
                        />
                        {getIn(errors, `content.pairs.${index}.source`) && (getIn(touched, `content.pairs.${index}.source`) || submitCount > 0) && <p role="alert" className="mt-1 text-sm text-red-600">{translateValidationMessage(String(getIn(errors, `content.pairs.${index}.source`)), locale)}</p>}
                      </div>
                      <div>
                        <MemoryItemEditor
                          name={`content-pairs-${index}-target`}
                          title={activityMode === "multiple_choice" ? `${t("activity.form.correctOption")} *` : `${t("activity.form.matching")} *`}
                          value={pair.target}
                          invalid={Boolean(getIn(errors, `content.pairs.${index}.target`) && (getIn(touched, `content.pairs.${index}.target`) || submitCount > 0))}
                          onChange={(item) => void setFieldValue(`content.pairs.${index}.target`, item)}
                        />
                        {getIn(errors, `content.pairs.${index}.target`) && (getIn(touched, `content.pairs.${index}.target`) || submitCount > 0) && <p role="alert" className="mt-1 text-sm text-red-600">{translateValidationMessage(String(getIn(errors, `content.pairs.${index}.target`)), locale)}</p>}
                      </div>
                      <button type="button" onClick={() => remove(index)} disabled={values.content.pairs.length <= 3} aria-label={`${activityMode === "multiple_choice" ? t("activity.form.removeQuestion") : t("activity.form.removePair")} ${index + 1}`} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-border px-3 py-2 text-sm font-semibold text-red-600 disabled:opacity-40"><Trash2 size={16} aria-hidden="true" /> {t("activity.form.removeAnswer")}</button>
                    </fieldset>
                  ))}
                  <button type="button" onClick={() => push({ id: createDragDropId("pair"), source: { type: "text", value: "" }, target: { type: "text", value: "" } })} disabled={values.content.pairs.length >= 50} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-border px-4 py-2 text-sm font-semibold text-dark disabled:opacity-40"><Plus size={17} aria-hidden="true" /> {activityMode === "multiple_choice" ? t("activity.form.addQuestion") : t("activity.form.addPair")}</button>
                </div>
              )}
            </FieldArray>
            {getIn(errors, "content.pairs") && submitCount > 0 && <p role="alert" className="mt-3 text-sm text-red-600">{typeof getIn(errors, "content.pairs") === "string" ? String(getIn(errors, "content.pairs")) : t("activity.form.reviewMatches")}</p>}
          </section>
          {submitError && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{submitError}</p>}
          <div className="flex justify-end"><button type="submit" disabled={isSubmitting} className="inline-flex min-h-11 items-center justify-center rounded-xl bg-dark px-6 py-3 text-sm font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring disabled:opacity-50">{isSubmitting ? t("activity.form.saving") : effectiveSubmitLabel}</button></div>
        </Form>
      )}
    </Formik>
  );
}

export function SentenceCompletionForm({ onSubmit, submitError, initialValues: suppliedInitialValues, submitLabel }: Readonly<CommonProps<CreateSentenceCompletionFormValues>>) {
  const { t, locale } = useTranslation();
  const effectiveSubmitLabel = submitLabel ?? t("activity.form.saveDraft");
  const [aiOpen, setAiOpen] = useState(false);
  const textSelections = useRef<Record<string, { start: number; end: number; selectedText: string }>>({});
  const defaultInitialValues = useMemo<CreateSentenceCompletionFormValues>(() => ({
    name: "", description: "", difficulty: "EASY",
    content: {
      words: [],
      sentences: [{
        id: createDragDropId("sentence"),
        parts: [{ id: createDragDropId("text"), type: "text", value: "" }],
      }],
    },
  }), []);

  const initialValues = suppliedInitialValues ?? defaultInitialValues;
  return (
    <Formik enableReinitialize initialValues={initialValues} validationSchema={createSentenceCompletionSchema} onSubmit={onSubmit}>
      {({ values, errors, touched, submitCount, isSubmitting, setFieldValue }) => (
        <Form noValidate className="space-y-6">
          <ScrollToFirstError />
          <ActivityCoverField />
          <ValidationErrorSummary />
          <AiActivitySuggestionsPanel activityType="sentence_completion" open={aiOpen} onClose={() => setAiOpen(false)} />
          <ActivityDetailsFields />
          <section className="rounded-2xl border border-border bg-surface p-5 shadow-sm sm:p-7">
            <div className="mb-5 flex flex-wrap items-start justify-between gap-3"><div><h2 className="text-lg font-semibold text-dark">{t("activity.form.wordBankTitle")}</h2><p className="mt-1 text-sm text-muted">{t("activity.form.wordBankDescription")}</p></div><button type="button" onClick={() => setAiOpen(true)} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-sm font-semibold text-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"><Sparkles size={16} aria-hidden="true" /> {t("activity.form.createWithAi")}</button></div>
            <FieldArray name="content.words">
              {({ push, remove }) => (
                <div className="space-y-3">
                  {values.content.words.map((word, index) => (
                    <div key={word.id} className="grid gap-3 sm:grid-cols-[1fr_auto]">
                      <div><label htmlFor={`word-${index}`} className={labelClass}>{t("activity.form.word")} {index + 1} *</label><Field id={`word-${index}`} name={`content.words.${index}.text`} maxLength={150} className={inputClass} aria-invalid={Boolean(getIn(errors, `content.words.${index}.text`) && submitCount > 0)} />{getIn(errors, `content.words.${index}.text`) && submitCount > 0 && <p role="alert" className="mt-1 text-sm text-red-600">{translateValidationMessage(String(getIn(errors, `content.words.${index}.text`)), locale)}</p>}</div>
                      <button type="button" onClick={() => remove(index)} disabled={values.content.words.length <= 1} aria-label={`${t("activity.form.removeWord")} ${index + 1}`} className="mt-auto inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-border px-3 py-2 text-sm font-semibold text-red-600 disabled:opacity-40"><Trash2 size={16} aria-hidden="true" /> {t("common.remove")}</button>
                    </div>
                  ))}
                  <button type="button" onClick={() => push({ id: createDragDropId("word"), text: "" })} disabled={values.content.words.length >= 200} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-border px-4 py-2 text-sm font-semibold text-dark disabled:opacity-40"><Plus size={17} aria-hidden="true" /> {t("activity.form.addWord")}</button>
                </div>
              )}
            </FieldArray>
          </section>
          <section className="rounded-2xl border border-border bg-surface p-5 shadow-sm sm:p-7">
            <div className="mb-5">
              <h2 className="text-lg font-semibold text-dark">{t("activity.form.sentencesBlanks")}</h2>
              <p className="mt-1 text-sm text-muted">{t("activity.form.sentenceHelp")}</p>
            </div>
            <FieldArray name="content.sentences">
              {({ push, remove }) => (
                <div className="space-y-5">
                  {values.content.sentences.map((sentence, sentenceIndex) => {
                    const getPartText = (part: SentencePartValue): string => part.type === "text"
                      ? part.value
                      : values.content.words.find((word) => word.id === part.expectedWordId)?.text ?? "";
                    const sentenceText = sentence.parts.map(getPartText).join("");
                    const blankParts = sentence.parts.filter((part) => part.type === "blank");
                    return (
                      <fieldset key={sentence.id} className="rounded-xl border border-border p-4 sm:p-5">
                        <legend className="px-1 text-sm font-semibold text-dark">{t("activity.form.sentencesBlanks")} {sentenceIndex + 1}</legend>
                        <label htmlFor={`sentence-${sentenceIndex}-text`} className={labelClass}>{t("activity.form.addSegment")} *</label>
                        <textarea
                          id={`sentence-${sentenceIndex}-text`}
                          value={sentenceText}
                          onChange={(event) => {
                            const removedWordIds = sentence.parts.filter((part) => part.type === "blank").map((part) => part.expectedWordId);
                            void setFieldValue("content.words", values.content.words.filter((word) => !removedWordIds.includes(word.id)));
                            void setFieldValue(`content.sentences.${sentenceIndex}.parts`, [{ id: createDragDropId("text"), type: "text", value: event.target.value }]);
                            delete textSelections.current[sentence.id];
                          }}
                          onSelect={(event) => {
                            const field = event.currentTarget;
                            textSelections.current[sentence.id] = {
                              start: field.selectionStart,
                              end: field.selectionEnd,
                              selectedText: field.value.slice(field.selectionStart, field.selectionEnd),
                            };
                          }}
                          rows={6}
                          maxLength={2000}
                          className={passageTextClass}
                          aria-invalid={Boolean(getIn(errors, `content.sentences.${sentenceIndex}.parts`) && submitCount > 0)}
                        />
                        <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
                          <span className="text-xs text-muted">{sentenceText.length}/2000 "caracteres" · {blankParts.length} {t("activity.form.blank")}</span>
                          <button
                            type="button"
                            onMouseDown={(event) => event.preventDefault()}
                            disabled={!textSelections.current[sentence.id]?.selectedText.trim() || values.content.words.length >= 200}
                            onClick={() => {
                              const selection = textSelections.current[sentence.id];
                              if (!selection || selection.start >= selection.end || !selection.selectedText.trim()) return;
                              let cursor = 0;
                              let inserted = false;
                              const wordId = createDragDropId("word");
                              const blankId = createDragDropId("blank");
                              const nextParts: SentencePartValue[] = [];
                              for (const part of sentence.parts) {
                                const partText = getPartText(part);
                                const partStart = cursor;
                                const partEnd = cursor + partText.length;
                                if (!inserted && part.type === "text" && selection.start >= partStart && selection.end <= partEnd) {
                                  const localStart = selection.start - partStart;
                                  const localEnd = selection.end - partStart;
                                  nextParts.push(
                                    { id: createDragDropId("text"), type: "text", value: part.value.slice(0, localStart) },
                                    { id: blankId, type: "blank", expectedWordId: wordId },
                                    { id: createDragDropId("text"), type: "text", value: part.value.slice(localEnd) },
                                  );
                                  inserted = true;
                                } else {
                                  nextParts.push(part);
                                }
                                cursor = partEnd;
                              }
                              if (!inserted) return;
                              void setFieldValue(`content.sentences.${sentenceIndex}.parts`, nextParts);
                              void setFieldValue("content.words", [...values.content.words, { id: wordId, text: selection.selectedText.trim() }]);
                              delete textSelections.current[sentence.id];
                            }}
                            className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-dark px-3 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
                          >
                            <Plus size={16} aria-hidden="true" /> {t("activity.form.insertBlank")}
                          </button>
                        </div>
                        <div className="mt-4 rounded-xl border border-border bg-background p-3 sm:p-4">
                          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">"Prévia da execução"</p>
                          <p className="text-base leading-9 text-dark">
                            {sentence.parts.map((part) => part.type === "text" ? (
                              <span key={part.id} className="whitespace-pre-wrap">{part.value}</span>
                            ) : (
                              <span key={part.id} className="mx-1 inline-flex min-h-8 min-w-24 items-center justify-center rounded-md border-b-2 border-primary bg-primary/5 px-3 align-baseline text-sm font-semibold text-primary">
                                {" "}
                              </span>
                            ))}
                          </p>
                        </div>
                        {blankParts.length > 0 && (
                          <div className="mt-5 space-y-3 border-t border-border pt-4">
                            <h3 className="text-sm font-semibold text-dark">Configuração das lacunas ({blankParts.length})</h3>
                            {sentence.parts.map((part, partIndex) => part.type === "blank" ? (
                              <article key={part.id} className="rounded-xl border border-border bg-background p-3 sm:p-4">
                                <div className="flex items-center justify-between gap-3">
                                  <div className="min-w-0">
                                    <p className="text-xs font-semibold uppercase text-muted">{t("activity.form.blank")} {sentence.parts.slice(0, partIndex + 1).filter((item) => item.type === "blank").length}</p>
                                    <p className="mt-1 font-medium text-dark">{values.content.words.find((word) => word.id === part.expectedWordId)?.text ?? ""}</p>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const restoredText = values.content.words.find((word) => word.id === part.expectedWordId)?.text ?? "";
                                      const nextParts = sentence.parts.map((item) => item.id === part.id
                                        ? { id: createDragDropId("text"), type: "text" as const, value: restoredText }
                                        : item);
                                      void setFieldValue(`content.sentences.${sentenceIndex}.parts`, nextParts);
                                      void setFieldValue("content.words", values.content.words.filter((word) => word.id !== part.expectedWordId));
                                    }}
                                    aria-label={t("activity.form.removeBlank")}
                                    className="rounded-lg p-2 text-red-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
                                  ><Trash2 size={17} aria-hidden="true" /></button>
                                </div>
                                <label htmlFor={`sentence-${sentenceIndex}-blank-${part.id}`} className="mt-3 block text-sm font-medium text-dark">{t("activity.form.wordLabel")} *</label>
                                <select
                                  id={`sentence-${sentenceIndex}-blank-${part.id}`}
                                  value={part.expectedWordId}
                                  onChange={(event) => void setFieldValue(`content.sentences.${sentenceIndex}.parts.${partIndex}.expectedWordId`, event.target.value)}
                                  className={inputClass}
                                >
                                  <option value="">{t("activity.form.select")}</option>
                                  {values.content.words.filter((word) => word.text.trim()).map((word) => <option key={word.id} value={word.id}>{word.text}</option>)}
                                </select>
                              </article>
                            ) : null)}
                          </div>
                        )}
                        <button type="button" onClick={() => remove(sentenceIndex)} disabled={values.content.sentences.length <= 1} className="mt-4 inline-flex min-h-9 items-center gap-2 rounded-lg px-2 text-sm font-semibold text-red-600 disabled:opacity-40"><Trash2 size={15} aria-hidden="true" /> {t("activity.form.removeSentence")}</button>
                      </fieldset>
                    );
                  })}
                  <button type="button" onClick={() => push({ id: createDragDropId("sentence"), parts: [{ id: createDragDropId("text"), type: "text", value: "" }] })} disabled={values.content.sentences.length >= 100} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-border px-4 py-2 text-sm font-semibold text-dark disabled:opacity-40"><Plus size={17} aria-hidden="true" /> {t("activity.form.addSentence")}</button>
                </div>
              )}
            </FieldArray>
          </section>
          {submitError && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{submitError}</p>}
          <div className="flex justify-end"><button type="submit" disabled={isSubmitting} className="inline-flex min-h-11 items-center justify-center rounded-xl bg-dark px-6 py-3 text-sm font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring disabled:opacity-50">{isSubmitting ? t("activity.form.saving") : effectiveSubmitLabel}</button></div>
        </Form>
      )}
    </Formik>
  );
}
