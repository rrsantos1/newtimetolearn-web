import { Field, FieldArray, Form, Formik, getIn, useFormikContext } from "formik";
import * as Yup from "yup";
import { useEffect, useMemo, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { ActivityCoverField } from "@/modules/activities/components/ActivityCoverField";
import { createDragDropId } from "@/modules/activities/schemas/createDragDropSchemas";
import type { CreateSentenceOrderFormValues } from "@/modules/activities/schemas/createDragDropSchemas";
import { useTranslation } from "@/hooks/useTranslation";

interface SentenceOrderDraftValues extends Omit<CreateSentenceOrderFormValues, "content"> {
  content: { sentences: Array<{ id: string; text: string }> };
}

function createSchema(t: (key: string) => string) {
  return Yup.object({
  name: Yup.string().trim().required(t("sentenceOrder.form.nameRequired")).max(120),
  description: Yup.string().ensure().max(2000),
  difficulty: Yup.mixed<"EASY" | "MEDIUM" | "HARD">().oneOf(["EASY", "MEDIUM", "HARD"]).required(),
  content: Yup.object({
    sentences: Yup.array().of(Yup.object({
      id: Yup.string().required(),
      text: Yup.string().trim().required(t("sentenceOrder.form.sentenceRequired"))
        .test("word-count", t("sentenceOrder.form.wordCountError"), value => {
          const count = value?.trim().split(/\s+/u).filter(Boolean).length ?? 0;
          return count >= 2 && count <= 100;
        })
        .test("word-length", t("sentenceOrder.form.wordLengthError"), value =>
          (value?.trim().split(/\s+/u).filter(Boolean) ?? []).every(word => word.length <= 150),
        ),
    })).min(1, t("sentenceOrder.form.minimumSentences")).max(10, t("sentenceOrder.form.maximumSentences")).required(),
  }),
  });
}

const inputClass = "min-h-11 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-dark focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20";

function ScrollToFirstError() {
  const { errors, submitCount, isValidating } = useFormikContext<SentenceOrderDraftValues>();
  const [handledSubmitCount, setHandledSubmitCount] = useState(0);

  useEffect(() => {
    if (submitCount <= handledSubmitCount || isValidating || Object.keys(errors).length === 0) return;

    const timeoutId = window.setTimeout(() => {
      const invalidField = document.querySelector<HTMLElement>(
        'input[aria-invalid="true"], textarea[aria-invalid="true"], select[aria-invalid="true"]',
      );
      const errorSummary = document.getElementById("sentence-order-validation-summary");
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
  const { errors, submitCount, isValidating } = useFormikContext<SentenceOrderDraftValues>();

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
    <section
      id="sentence-order-validation-summary"
      role="alert"
      tabIndex={-1}
      aria-labelledby="sentence-order-validation-title"
      className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-400"
    >
      <h2 id="sentence-order-validation-title" className="font-semibold">{t("sentenceOrder.form.validationTitle")}</h2>
      <ul className="mt-2 list-disc space-y-1 pl-5">
        {[...new Set(messages)].map((message, index) => <li key={`${message}-${index}`}>{message}</li>)}
      </ul>
    </section>
  );
}

function toDraftValues(values: CreateSentenceOrderFormValues): SentenceOrderDraftValues {
  return {
    ...values,
    content: {
      sentences: values.content.sentences.map(sentence => ({
        id: sentence.id,
        text: sentence.words.map(word => word.text).join(" "),
      })),
    },
  };
}

export function SentenceOrderForm({ onSubmit, submitError, initialValues: suppliedInitialValues }: Readonly<{
  onSubmit: (values: CreateSentenceOrderFormValues) => Promise<void>;
  submitError: string;
  initialValues?: CreateSentenceOrderFormValues;
}>) {
  const { t } = useTranslation();
  const schema = useMemo(() => createSchema(t), [t]);
  const defaultInitialValues = useMemo<SentenceOrderDraftValues>(() => ({
    name: "", description: "", difficulty: "EASY",
    content: { sentences: [{ id: createDragDropId("sentence"), text: "" }] },
  }), []);
  const initialValues = suppliedInitialValues ? toDraftValues(suppliedInitialValues) : defaultInitialValues;

  async function handleSubmit(values: SentenceOrderDraftValues): Promise<void> {
    const payload: CreateSentenceOrderFormValues = {
      ...values,
      content: {
        sentences: values.content.sentences.map(sentence => ({
          id: sentence.id,
          words: sentence.text.trim().split(/\s+/u).filter(Boolean).map(text => ({
            id: createDragDropId("word"),
            text,
          })),
        })),
      },
    };
    await onSubmit(payload);
  }

  return <Formik enableReinitialize initialValues={initialValues} validationSchema={schema} onSubmit={handleSubmit}>
    {({ values, errors, submitCount, isSubmitting }) => <Form noValidate className="space-y-6">
      <ScrollToFirstError />
      <ActivityCoverField compact />
      <ValidationErrorSummary />
      <section className="rounded-2xl border border-border bg-surface p-5 shadow-sm sm:p-7">
        <h2 className="text-lg font-semibold text-dark">{t("sentenceOrder.form.activityInfo")}</h2>
        <div className="mt-4 grid gap-4">
          <label className="text-sm font-medium text-dark">{t("sentenceOrder.form.name")}
            <Field name="name" maxLength={120} className={inputClass} aria-required="true" aria-invalid={Boolean(errors.name && submitCount > 0)} />
            {errors.name && submitCount > 0 && <span role="alert" className="text-sm text-red-600">{errors.name}</span>}
          </label>
          <label className="text-sm font-medium text-dark">{t("sentenceOrder.form.instructions")}<Field as="textarea" id="description" name="description" rows={3} maxLength={2000} className={inputClass} /></label>
          <label className="text-sm font-medium text-dark">{t("sentenceOrder.form.difficulty")}
            <Field as="select" name="difficulty" className={inputClass}><option value="EASY">{t("sentenceOrder.form.easy")}</option><option value="MEDIUM">{t("sentenceOrder.form.medium")}</option><option value="HARD">{t("sentenceOrder.form.hard")}</option></Field>
          </label>
        </div>
      </section>
      <section className="rounded-2xl border border-border bg-surface p-5 shadow-sm sm:p-7">
        <h2 className="text-lg font-semibold text-dark">{t("sentenceOrder.form.sentences")}</h2>
        <p className="mt-1 text-sm text-muted">{t("sentenceOrder.form.sentencesHint")}</p>
        <FieldArray name="content.sentences">{({ push, remove }) => <div className="mt-4 space-y-5">
          {values.content.sentences.map((sentence, sentenceIndex) => {
            const textError = getIn(errors, `content.sentences.${sentenceIndex}.text`);
            const wordCount = sentence.text.trim().split(/\s+/u).filter(Boolean).length;
            return <fieldset key={sentence.id} className="rounded-xl border border-border p-4">
              <legend className="px-1 text-sm font-semibold text-dark">{t("sentenceOrder.form.sentence", { index: sentenceIndex + 1 })}</legend>
              <label className="block text-sm font-medium text-dark" htmlFor={`sentence-order-${sentence.id}`}>{t("sentenceOrder.form.enterSentence")}
                <Field
                  as="textarea"
                  id={`sentence-order-${sentence.id}`}
                  name={`content.sentences.${sentenceIndex}.text`}
                  rows={3}
                  maxLength={15000}
                  placeholder={t("sentenceOrder.form.example")}
                  className={`${inputClass} mt-2 min-h-24 resize-y`}
                  aria-invalid={Boolean(textError && submitCount > 0)}
                  aria-describedby={textError && submitCount > 0 ? `sentence-error-${sentence.id}` : undefined}
                />
              </label>
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs text-muted">{t("sentenceOrder.form.wordCount", { count: wordCount })}</span>
                {textError && submitCount > 0 && <span id={`sentence-error-${sentence.id}`} role="alert" className="text-sm text-red-600">{String(textError)}</span>}
              </div>
              <button type="button" onClick={() => remove(sentenceIndex)} disabled={values.content.sentences.length <= 1} className="mt-3 inline-flex min-h-10 items-center gap-2 rounded-xl px-2 text-sm font-semibold text-red-600 disabled:opacity-40"><Trash2 size={15} /> {t("sentenceOrder.form.removeSentence")}</button>
            </fieldset>;
          })}
          <button type="button" onClick={() => push({ id: createDragDropId("sentence"), text: "" })} disabled={values.content.sentences.length >= 10} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-border px-4 text-sm font-semibold text-dark disabled:opacity-40"><Plus size={17} /> {t("sentenceOrder.form.addSentence", { count: values.content.sentences.length })}</button>
        </div>}</FieldArray>
      </section>
      {submitError && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{submitError}</p>}
      <div className="flex justify-end"><button type="submit" disabled={isSubmitting} className="inline-flex min-h-11 items-center justify-center rounded-xl bg-dark px-6 py-3 text-sm font-semibold text-white disabled:opacity-50">{isSubmitting ? t("sentenceOrder.form.saving") : t("sentenceOrder.form.saveDraft")}</button></div>
    </Form>}
  </Formik>;
}
