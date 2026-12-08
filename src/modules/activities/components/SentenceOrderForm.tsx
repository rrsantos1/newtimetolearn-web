import { Field, FieldArray, Form, Formik, getIn } from "formik";
import * as Yup from "yup";
import { useMemo } from "react";
import { Plus, Trash2 } from "lucide-react";
import { ActivityCoverField } from "@/modules/activities/components/ActivityCoverField";
import { createDragDropId } from "@/modules/activities/schemas/createDragDropSchemas";
import type { CreateSentenceOrderFormValues } from "@/modules/activities/schemas/createDragDropSchemas";

const schema = Yup.object({
  name: Yup.string().trim().required("Informe o nome da atividade.").max(120),
  description: Yup.string().max(2000).defined(),
  difficulty: Yup.mixed<"EASY" | "MEDIUM" | "HARD">().oneOf(["EASY", "MEDIUM", "HARD"]).required(),
  content: Yup.object({
    sentences: Yup.array().of(Yup.object({
      id: Yup.string().required(),
      words: Yup.array().of(Yup.object({
        id: Yup.string().required(),
        text: Yup.string().trim().required("Informe todas as palavras.").max(150),
      })).min(2, "Cada frase precisa ter pelo menos duas palavras.").max(100, "Cada frase pode ter no máximo 100 palavras.").required()
        .test("no-empty-words", "Preencha todas as palavras.", words => Boolean(words?.every(word => word?.text.trim()))),
    })).min(1, "Adicione pelo menos uma frase.").max(10, "O limite é de 10 frases.").required()
      .test("max-total-words", "A atividade pode conter no máximo 200 palavras no total.", sentences => (sentences ?? []).reduce((total, sentence) => total + (sentence?.words?.length ?? 0), 0) <= 200),
  }),
});
const inputClass = "min-h-11 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-dark focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20";

export function SentenceOrderForm({ onSubmit, submitError, initialValues: suppliedInitialValues }: Readonly<{
  onSubmit: (values: CreateSentenceOrderFormValues) => Promise<void>;
  submitError: string;
  initialValues?: CreateSentenceOrderFormValues;
}>) {
  const defaultInitialValues = useMemo<CreateSentenceOrderFormValues>(() => ({
    name: "", description: "", difficulty: "EASY",
    content: { sentences: [{ id: createDragDropId("sentence"), words: [
      { id: createDragDropId("word"), text: "" }, { id: createDragDropId("word"), text: "" },
    ] }] },
  }), []);
  const initialValues = suppliedInitialValues ?? defaultInitialValues;
  return <Formik enableReinitialize initialValues={initialValues} validationSchema={schema} onSubmit={onSubmit}>
    {({ values, errors, submitCount, isSubmitting }) => <Form noValidate className="space-y-6">
      <ActivityCoverField />
      <section className="rounded-2xl border border-border bg-surface p-5 shadow-sm sm:p-7">
        <h2 className="text-lg font-semibold text-dark">Informações da atividade</h2>
        <div className="mt-4 grid gap-4">
          <label className="text-sm font-medium text-dark">Nome *
            <Field name="name" maxLength={120} className={inputClass} aria-required="true" aria-invalid={Boolean(errors.name && submitCount > 0)} />
            {errors.name && submitCount > 0 && <span role="alert" className="text-sm text-red-600">{errors.name}</span>}
          </label>
          <label className="text-sm font-medium text-dark">Instruções<Field as="textarea" name="description" rows={3} maxLength={2000} className={inputClass} /></label>
          <label className="text-sm font-medium text-dark">Dificuldade
            <Field as="select" name="difficulty" className={inputClass}><option value="EASY">Fácil</option><option value="MEDIUM">Média</option><option value="HARD">Difícil</option></Field>
          </label>
        </div>
      </section>
      <section className="rounded-2xl border border-border bg-surface p-5 shadow-sm sm:p-7">
        <h2 className="text-lg font-semibold text-dark">Frases (1 a 10)</h2>
        <p className="mt-1 text-sm text-muted">Digite cada frase na ordem correta. Separe cada palavra em um campo e mantenha a pontuação junto à palavra.</p>
        <FieldArray name="content.sentences">{({ push, remove }) => <div className="mt-4 space-y-5">
          {values.content.sentences.map((sentence, sentenceIndex) => <fieldset key={sentence.id} className="rounded-xl border border-border p-4">
            <legend className="px-1 text-sm font-semibold text-dark">Frase {sentenceIndex + 1}</legend>
            <FieldArray name={`content.sentences.${sentenceIndex}.words`}>{({ push: addWord, remove: removeWord }) => <div className="space-y-3">
              {sentence.words.map((word, wordIndex) => <div key={word.id} className="flex items-end gap-2">
                <label className="flex-1 text-sm text-dark">Palavra {wordIndex + 1}
                  <Field name={`content.sentences.${sentenceIndex}.words.${wordIndex}.text`} maxLength={150} className={inputClass} aria-invalid={Boolean(getIn(errors, `content.sentences.${sentenceIndex}.words.${wordIndex}.text`) && submitCount > 0)} />
                  {getIn(errors, `content.sentences.${sentenceIndex}.words.${wordIndex}.text`) && submitCount > 0 && <span role="alert" className="mt-1 block text-sm text-red-600">{String(getIn(errors, `content.sentences.${sentenceIndex}.words.${wordIndex}.text`))}</span>}
                </label>
                <button type="button" onClick={() => removeWord(wordIndex)} disabled={sentence.words.length <= 2} aria-label={`Remover palavra ${wordIndex + 1}`} className="mb-0.5 inline-flex min-h-11 items-center justify-center rounded-xl border border-border px-3 text-red-600 disabled:opacity-40"><Trash2 size={16} /></button>
              </div>)}
              <button type="button" onClick={() => addWord({ id: createDragDropId("word"), text: "" })} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-border px-3 text-sm font-semibold text-dark"><Plus size={16} /> Adicionar palavra</button>
            </div>}</FieldArray>
            <button type="button" onClick={() => remove(sentenceIndex)} disabled={values.content.sentences.length <= 1} className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-xl px-2 text-sm font-semibold text-red-600 disabled:opacity-40"><Trash2 size={15} /> Remover frase</button>
          </fieldset>)}
          <button type="button" onClick={() => push({ id: createDragDropId("sentence"), words: [{ id: createDragDropId("word"), text: "" }, { id: createDragDropId("word"), text: "" }] })} disabled={values.content.sentences.length >= 10} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-border px-4 text-sm font-semibold text-dark disabled:opacity-40"><Plus size={17} /> Adicionar frase ({values.content.sentences.length}/10)</button>
        </div>}</FieldArray>
      </section>
      {submitError && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{submitError}</p>}
      <div className="flex justify-end"><button type="submit" disabled={isSubmitting} className="inline-flex min-h-11 items-center justify-center rounded-xl bg-dark px-6 py-3 text-sm font-semibold text-white disabled:opacity-50">{isSubmitting ? "Salvando..." : "Salvar rascunho"}</button></div>
    </Form>}
  </Formik>;
}
