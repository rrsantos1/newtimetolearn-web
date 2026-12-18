import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/router";
import axios from "axios";
import Link from "next/link";
import { Sparkles, Trash2, X } from "lucide-react";
import { ActivityCoverSelector, type ActivityCoverSelection } from "@/modules/activities/components/ActivityCoverSelector";
import { RoleBasedLayout } from "@/components/layout/RoleBasedLayout";
import { fillInBlanksService } from "@/modules/activities/services/fillInBlanksService";
import type { FillInBlanksBlank, FillInBlanksContent } from "@/modules/activities/services/fillInBlanksService";

interface Props { slug?: string }

interface BlankDraft extends FillInBlanksBlank {
  answersText: string;
  optionsText: string;
}

const fieldClass = "mt-1 min-h-11 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring";
const buttonClass = "inline-flex min-h-11 items-center justify-center rounded-xl bg-primary px-5 py-2 text-sm font-semibold text-white hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring disabled:cursor-not-allowed disabled:opacity-50";

function toDraft(blank: FillInBlanksBlank): BlankDraft {
  return { ...blank, answersText: blank.answers.join(", "), optionsText: blank.options.join(", ") };
}

function toContent(text: string, instructions: string, blanks: BlankDraft[]): FillInBlanksContent {
  return {
    language: "pt-BR",
    instructions: instructions.trim() || "Complete as lacunas do texto.",
    text,
    blanks: blanks.map(({ id, startOffset, endOffset, answersText, optionsText }) => ({
      id, startOffset, endOffset,
      answers: [...new Set(answersText.split(",").map((value) => value.trim()).filter(Boolean))],
      options: [...new Set(optionsText.split(",").map((value) => value.trim()).filter(Boolean))],
    })),
  };
}

function findOccurrences(text: string, answer: string, used: Array<{ startOffset: number; endOffset: number }>): { startOffset: number; endOffset: number } | null {
  const normalized = text.toLocaleLowerCase("pt-BR");
  const target = answer.toLocaleLowerCase("pt-BR");
  let from = 0;
  while (from < normalized.length) {
    const startOffset = normalized.indexOf(target, from);
    if (startOffset < 0) return null;
    const endOffset = startOffset + answer.length;
    if (!used.some((item) => startOffset < item.endOffset && endOffset > item.startOffset)) return { startOffset, endOffset };
    from = endOffset;
  }
  return null;
}

export function FillInBlanksEditor({ slug }: Readonly<Props>) {
  const router = useRouter();
  const textRef = useRef<HTMLTextAreaElement>(null);
  const titleRef = useRef<HTMLInputElement>(null);
  const answerRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const [name, setName] = useState("");
  const [cover, setCover] = useState<ActivityCoverSelection | null>(null);
  const [description, setDescription] = useState("");
  const [difficulty, setDifficulty] = useState<"EASY" | "MEDIUM" | "HARD">("MEDIUM");
  const [instructions, setInstructions] = useState("Complete as lacunas do texto.");
  const [text, setText] = useState("");
  const [blanks, setBlanks] = useState<BlankDraft[]>([]);
  const [selection, setSelection] = useState({ start: 0, end: 0, value: "" });
  const [topic, setTopic] = useState("");
  const [objective, setObjective] = useState("");
  const [wordCount, setWordCount] = useState(180);
  const [gradeLevel, setGradeLevel] = useState("");
  const [showAi, setShowAi] = useState(false);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  function focusInvalidField(field: string): void {
    const normalized = field.toLowerCase();
    const target = normalized.includes("name") || normalized.includes("title") ? titleRef.current
      : normalized.includes("text") ? textRef.current
      : normalized.includes("answer") ? Object.values(answerRefs.current).find(Boolean) ?? null
      : null;
    target?.focus();
    target?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  function focusFirstInvalidAnswer(): void {
    const invalid = blanks.find((blank) => !blank.answersText.split(",").some((answer) => answer.trim()));
    if (invalid) {
      const target = answerRefs.current[invalid.id];
      target?.focus();
      target?.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }

  useEffect(() => {
    async function load(activitySlug: string): Promise<void> {
      try {
        const data = await fillInBlanksService.get(activitySlug);
        setName(data.name);
        setDescription(data.description ?? "");
        setDifficulty(data.difficulty);
        setInstructions(data.content.instructions);
        setText(data.content.text);
        setBlanks(data.content.blanks.map(toDraft));
      } catch (caught: unknown) {
        setError(axios.isAxiosError(caught) ? (caught.response?.data as { error?: { message?: string } } | undefined)?.error?.message ?? "Não foi possível carregar a atividade." : "Não foi possível carregar a atividade.");
      }
    }
    if (typeof slug === "string" && router.isReady) void load(slug);
  }, [router.isReady, slug]);


  function handleTextChange(value: string): void {
    setText(value);
    setBlanks([]);
    setNotice("O texto foi alterado. As lacunas anteriores foram removidas; selecione novamente os trechos desejados.");
  }

  function captureSelection(): void {
    const field = textRef.current;
    if (!field) return;
    setSelection({ start: field.selectionStart, end: field.selectionEnd, value: field.value.slice(field.selectionStart, field.selectionEnd) });
  }

  function addSelectedBlank(): void {
    const value = selection.value;
    if (!value.trim() || selection.end <= selection.start) {
      setError("Selecione primeiro uma palavra ou expressão no texto.");
      return;
    }
    if (blanks.some((blank) => selection.start < blank.endOffset && selection.end > blank.startOffset)) {
      setError("O trecho selecionado se sobrepõe a outra lacuna.");
      return;
    }
    const answer = value.trim();
    setBlanks((current) => [...current, {
      id: crypto.randomUUID(), startOffset: selection.start, endOffset: selection.end,
      answers: [answer], options: [], answersText: answer, optionsText: "",
    }].sort((a, b) => a.startOffset - b.startOffset));
    setError("");
    setSelection({ start: 0, end: 0, value: "" });
  }

  function updateBlank(id: string, field: "answersText" | "optionsText", value: string): void {
    setBlanks((current) => current.map((blank) => blank.id === id ? { ...blank, [field]: value } : blank));
  }

  async function generateText(): Promise<void> {
    setLoading(true);
    setError("");
    setNotice("");
    try {
      const generated = await fillInBlanksService.generateText({
        topic: topic.trim(), objective: objective.trim(), wordCount, difficulty: difficulty.toLowerCase() as "easy" | "medium" | "hard",
        ...(gradeLevel.trim() ? { gradeLevel: gradeLevel.trim() } : {}),
      });
      const generatedBlanks: BlankDraft[] = [];
      for (const suggestion of generated.blanks) {
        const found = findOccurrences(generated.text, suggestion.answer, generatedBlanks);
        if (!found) continue;
        const expected = generated.text.slice(found.startOffset, found.endOffset);
        const answers = [...new Map([expected, ...suggestion.alternatives].map((answer) => [answer.trim().toLocaleLowerCase("pt-BR"), answer.trim()] as const)).values()];
        generatedBlanks.push({
          id: crypto.randomUUID(), ...found, answers, options: [],
          answersText: answers.join(", "), optionsText: "",
        });
      }
      setName((current) => current || generated.title);
      setText(generated.text);
      setBlanks(generatedBlanks.sort((a, b) => a.startOffset - b.startOffset));
      setShowAi(false);
      setNotice(`Texto gerado com ${generatedBlanks.length} lacunas. Revise as respostas antes de salvar.`);
    } catch (caught: unknown) {
      setError(axios.isAxiosError(caught) ? (caught.response?.data as { error?: { message?: string } } | undefined)?.error?.message ?? "Não foi possível gerar o texto." : "Não foi possível gerar o texto.");
    } finally {
      setLoading(false);
    }
  }

  async function save(): Promise<void> {
    setError("");
    if (!name.trim() || !text.trim() || blanks.length === 0) {
      setError("Informe o título, o texto e pelo menos uma lacuna.");
      focusInvalidField(!name.trim() ? "name" : "text");
      return;
    }
    const content = toContent(text, instructions, blanks);
    if (content.blanks.some((blank) => blank.answers.length === 0)) {
      setError("Cada lacuna precisa ter pelo menos uma resposta correta.");
      focusFirstInvalidAnswer();
      return;
    }
    setSaving(true);
    try {
      const input = { name: name.trim(), description: description.trim(), difficulty, ...(slug ? {} : { coverMediaAssetId: cover?.id ?? null }), content };
      if (slug) {
        await fillInBlanksService.edit(slug, input);
        setNotice("Atividade atualizada com sucesso.");
      } else {
        const created = await fillInBlanksService.create(input);
        await router.push(`/teacher/activities/fill-in-blanks/${encodeURIComponent(created.activity.slug)}/edit`);
      }
    } catch (caught: unknown) {
      if (axios.isAxiosError(caught)) {
        const responseData = caught.response?.data as { error?: { message?: string; details?: Array<{ field?: string }> } } | undefined;
        const details = responseData?.error?.details ?? [];
        setError(responseData?.error?.message ?? "Não foi possível salvar a atividade.");
        if (details.length > 0) focusInvalidField(details[0].field ?? "");
      } else {
        setError("Não foi possível salvar a atividade.");
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <RoleBasedLayout area="teacher" allowedRoles={["TEACHER", "ADMIN"]} title={slug ? "Editar Fill in the Blanks" : "Nova atividade Fill in the Blanks"} description="Crie textos com lacunas para seus alunos completarem.">
      <main className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6">
        <div className="mb-6 flex justify-end">
          <Link href="/teacher/activities" className="text-sm font-semibold text-primary underline">Voltar às atividades</Link>
        </div>
        {!slug && <ActivityCoverSelector value={cover} onChange={setCover} disabled={saving} />}
        <section className="grid gap-4 rounded-2xl border border-border bg-surface p-4 sm:grid-cols-2 sm:p-6">
          <label className="text-sm font-medium text-dark">Título *
            <input ref={titleRef} id="fill-blanks-title" value={name} onChange={(event) => setName(event.target.value)} maxLength={120} className={`${fieldClass} ${!name.trim() && error ? "border-red-500" : ""}`} aria-invalid={!name.trim() && Boolean(error)} required />
          </label>
          <label className="text-sm font-medium text-dark">Dificuldade
            <select value={difficulty} onChange={(event) => setDifficulty(event.target.value as typeof difficulty)} className={fieldClass}>
              <option value="EASY">Fácil</option><option value="MEDIUM">Média</option><option value="HARD">Difícil</option>
            </select>
          </label>
          <label className="text-sm font-medium text-dark sm:col-span-2">Descrição
            <input value={description} onChange={(event) => setDescription(event.target.value)} maxLength={2000} className={fieldClass} />
          </label>
          <label className="text-sm font-medium text-dark sm:col-span-2">Instruções para o aluno
            <input value={instructions} onChange={(event) => setInstructions(event.target.value)} maxLength={2000} className={fieldClass} />
          </label>
        </section>
        <section className="mt-5 rounded-2xl border border-border bg-surface p-4 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-semibold text-dark">Texto da atividade</h2>
            <button type="button" onClick={() => setShowAi(true)} className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-primary px-3 text-sm font-semibold text-primary focus-visible:outline-2 focus-visible:outline-focus-ring"><Sparkles size={16} /> Criar com IA</button>
          </div>
          {showAi && (
            <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-4">
              <section role="dialog" aria-modal="true" aria-labelledby="fill-blanks-ai-title" className="w-full max-w-2xl rounded-2xl border border-border bg-surface p-5 shadow-xl sm:p-7">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h3 id="fill-blanks-ai-title" className="text-lg font-semibold text-dark">Criar texto e lacunas com IA</h3>
                    <p className="mt-1 text-sm text-muted">Informe o tema e o objetivo pedagógico para gerar o conteúdo.</p>
                  </div>
                  <button type="button" onClick={() => setShowAi(false)} aria-label="Fechar" className="rounded-lg p-2 text-muted hover:bg-background focus-visible:outline-2 focus-visible:outline-focus-ring"><X size={18} /></button>
                </div>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <label className="text-sm font-medium text-dark sm:col-span-2">Tema *
                    <input value={topic} onChange={(event) => setTopic(event.target.value)} className={fieldClass} />
                  </label>
                  <label className="text-sm font-medium text-dark sm:col-span-2">Objetivo pedagógico *
                    <input value={objective} onChange={(event) => setObjective(event.target.value)} className={fieldClass} />
                  </label>
                  <label className="text-sm font-medium text-dark">Quantidade aproximada de palavras
                    <input type="number" min={50} max={600} value={wordCount} onChange={(event) => setWordCount(Number(event.target.value))} className={fieldClass} />
                  </label>
                  <label className="text-sm font-medium text-dark">Faixa escolar
                    <input value={gradeLevel} onChange={(event) => setGradeLevel(event.target.value)} className={fieldClass} />
                  </label>
                </div>
                {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
                <div className="mt-5 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                  <button type="button" onClick={() => setShowAi(false)} disabled={loading} className={buttonClass}>Cancelar</button>
                  <button type="button" disabled={loading || topic.trim().length < 2 || objective.trim().length < 2} onClick={() => void generateText()} className={buttonClass}>{loading ? "Gerando..." : "Gerar texto e lacunas"}</button>
                </div>
              </section>
            </div>
          )}
          <label htmlFor="fill-blanks-text" className="mt-4 block text-sm font-medium text-dark">Cole ou edite o texto abaixo. Para criar uma lacuna, selecione o trecho e clique em “Transformar seleção em lacuna”.</label>
          <textarea id="fill-blanks-text" ref={textRef} value={text} onChange={(event) => handleTextChange(event.target.value)} onSelect={captureSelection} rows={10} maxLength={4096} aria-invalid={!text.trim() && Boolean(error)} className={`${fieldClass} min-h-64 resize-y leading-7 ${!text.trim() && error ? "border-red-500" : ""}`} />
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-muted">{text.length}/4096 caracteres · {blanks.length} lacunas</span>
            <button type="button" onClick={addSelectedBlank} className={buttonClass}>Transformar seleção em lacuna</button>
          </div>
        </section>
        <section className="mt-5 rounded-2xl border border-border bg-surface p-4 sm:p-6">
          <h2 className="font-semibold text-dark">Configuração das lacunas</h2>
          {blanks.length === 0 ? <p className="mt-3 text-sm text-muted">Nenhuma lacuna criada. Selecione um trecho do texto ou gere as lacunas com IA.</p> : <div className="mt-4 space-y-4">
            {blanks.map((blank, index) => <article key={blank.id} className="rounded-xl border border-border p-3 sm:p-4">
              <div className="flex items-start justify-between gap-3"><div><p className="text-xs font-semibold uppercase text-muted">Lacuna {index + 1}</p><p className="mt-1 font-medium text-dark">“{text.slice(blank.startOffset, blank.endOffset)}”</p></div><button type="button" onClick={() => setBlanks((current) => current.filter((item) => item.id !== blank.id))} aria-label={`Remover lacuna ${index + 1}`} className="rounded-lg p-2 text-red-600 focus-visible:outline-2 focus-visible:outline-focus-ring"><Trash2 size={18} /></button></div>
              <label className="mt-3 block text-sm font-medium text-dark">Respostas corretas (separe por vírgula)<input ref={(element) => { answerRefs.current[blank.id] = element; }} value={blank.answersText} onChange={(event) => updateBlank(blank.id, "answersText", event.target.value)} className={fieldClass} aria-invalid={!blank.answersText.split(",").some((answer) => answer.trim())} /></label>
              <label className="mt-3 block text-sm font-medium text-dark">Opções adicionais do combo box (opcional; as respostas corretas também aparecem automaticamente. Se vazio, o aluno digitará a resposta)<input value={blank.optionsText} onChange={(event) => updateBlank(blank.id, "optionsText", event.target.value)} className={fieldClass} placeholder="Alternativa 1, Alternativa 2, Alternativa 3" /></label>
            </article>)}
          </div>}
        </section>
        {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        {notice && <p role="status" className="mt-4 rounded-lg bg-blue-50 p-3 text-sm text-blue-800">{notice}</p>}
        <div className="mt-6 flex justify-end"><button type="button" disabled={saving} onClick={() => void save()} className={buttonClass}>{saving ? "Salvando..." : slug ? "Salvar alterações" : "Criar atividade"}</button></div>
      </main>
    </RoleBasedLayout>
  );
}
