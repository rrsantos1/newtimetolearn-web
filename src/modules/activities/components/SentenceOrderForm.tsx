import { Field, FieldArray, Form, Formik, getIn, useFormikContext } from "formik";
import * as Yup from "yup";
import { useEffect, useMemo, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { ActivityCoverField } from "@/modules/activities/components/ActivityCoverField";
import { createDragDropId } from "@/modules/activities/schemas/createDragDropSchemas";
import type { CreateSentenceOrderFormValues } from "@/modules/activities/schemas/createDragDropSchemas";

interface SentenceOrderDraftValues extends Omit<CreateSentenceOrderFormValues, "content"> {
  content: { sentences: Array<{ id: string; text: string }> };
}

const schema = Yup.object({
  name: Yup.string().trim().required("Informe o nome da atividade.").max(120),
  description: Yup.string().ensure().max(2000),
  difficulty: Yup.mixed<"EASY" | "MEDIUM" | "HARD">().oneOf(["EASY", "MEDIUM", "HARD"]).required(),
  content: Yup.object({
    sentences: Yup.array().of(Yup.object({
      id: Yup.string().required(),
      text: Yup.string().trim().required("Digite a frase.")
        .test("word-count", "A frase precisa ter entre 2 e 100 palavras.", value => {
          const count = value?.trim().split(/\s+/u).filter(Boolean).length ?? 0;
          return count >= 2 && count <= 100;
        })
        .test("word-length", "Cada palavra pode ter no máximo 150 caracteres.", value =>
          (value?.trim().split(/\s+/u).filter(Boolean) ?? []).every(word => word.length <= 150),
        ),
    })).min(1, "Adicione pelo menos uma frase.").max(10, "O limite é de 10 frases.").required(),
  }),
});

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
      <h2 id="sentence-order-validation-title" className="font-semibold">Verifique os campos destacados:</h2>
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
        <h2 className="text-lg font-semibold text-dark">Informações da atividade</h2>
        <div className="mt-4 grid gap-4">
          <label className="text-sm font-medium text-dark">Nome *
            <Field name="name" maxLength={120} className={inputClass} aria-required="true" aria-invalid={Boolean(errors.name && submitCount > 0)} />
            {errors.name && submitCount > 0 && <span role="alert" className="text-sm text-red-600">{errors.name}</span>}
          </label>
          <label className="text-sm font-medium text-dark">Instruções<Field as="textarea" id="description" name="description" rows={3} maxLength={2000} className={inputClass} /></label>
          <label className="text-sm font-medium text-dark">Dificuldade
            <Field as="select" name="difficulty" className={inputClass}><option value="EASY">Fácil</option><option value="MEDIUM">Média</option><option value="HARD">Difícil</option></Field>
          </label>
        </div>
      </section>
      <section className="rounded-2xl border border-border bg-surface p-5 shadow-sm sm:p-7">
        <h2 className="text-lg font-semibold text-dark">Frases (1 a 10)</h2>
        <p className="mt-1 text-sm text-muted">Escreva cada frase normalmente. O sistema separará as palavras automaticamente pelos espaços, mantendo a pontuação junto à palavra.</p>
        <FieldArray name="content.sentences">{({ push, remove }) => <div className="mt-4 space-y-5">
          {values.content.sentences.map((sentence, sentenceIndex) => {
            const textError = getIn(errors, `content.sentences.${sentenceIndex}.text`);
            const wordCount = sentence.text.trim().split(/\s+/u).filter(Boolean).length;
            return <fieldset key={sentence.id} className="rounded-xl border border-border p-4">
              <legend className="px-1 text-sm font-semibold text-dark">Frase {sentenceIndex + 1}</legend>
              <label className="block text-sm font-medium text-dark" htmlFor={`sentence-order-${sentence.id}`}>Digite a frase completa
                <Field
                  as="textarea"
                  id={`sentence-order-${sentence.id}`}
                  name={`content.sentences.${sentenceIndex}.text`}
                  rows={3}
                  maxLength={15000}
                  placeholder="Ex.: The student reads a book every day."
                  className={`${inputClass} mt-2 min-h-24 resize-y`}
                  aria-invalid={Boolean(textError && submitCount > 0)}
                  aria-describedby={textError && submitCount > 0 ? `sentence-error-${sentence.id}` : undefined}
                />
              </label>
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs text-muted">{wordCount} palavra(s) · mínimo 2, máximo 100</span>
                {textError && submitCount > 0 && <span id={`sentence-error-${sentence.id}`} role="alert" className="text-sm text-red-600">{String(textError)}</span>}
              </div>
              <button type="button" onClick={() => remove(sentenceIndex)} disabled={values.content.sentences.length <= 1} className="mt-3 inline-flex min-h-10 items-center gap-2 rounded-xl px-2 text-sm font-semibold text-red-600 disabled:opacity-40"><Trash2 size={15} /> Remover frase</button>
            </fieldset>;
          })}
          <button type="button" onClick={() => push({ id: createDragDropId("sentence"), text: "" })} disabled={values.content.sentences.length >= 10} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-border px-4 text-sm font-semibold text-dark disabled:opacity-40"><Plus size={17} /> Adicionar frase ({values.content.sentences.length}/10)</button>
        </div>}</FieldArray>
      </section>
      {submitError && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{submitError}</p>}
      <div className="flex justify-end"><button type="submit" disabled={isSubmitting} className="inline-flex min-h-11 items-center justify-center rounded-xl bg-dark px-6 py-3 text-sm font-semibold text-white disabled:opacity-50">{isSubmitting ? "Salvando..." : "Salvar rascunho"}</button></div>
    </Form>}
  </Formik>;
}
