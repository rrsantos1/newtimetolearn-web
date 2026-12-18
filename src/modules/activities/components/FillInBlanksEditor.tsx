import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/router";
import axios from "axios";
import Link from "next/link";
import { LoaderCircle, Sparkles, Trash2, X } from "lucide-react";
import { RoleBasedLayout } from "@/components/layout/RoleBasedLayout";
import { ActivityCoverSelector } from "@/modules/activities/components/ActivityCoverSelector";
import type { ActivityCoverSelection } from "@/modules/activities/components/ActivityCoverSelector";
import { fillInBlanksService } from "@/modules/activities/services/fillInBlanksService";
import type { FillInBlanksBlank, FillInBlanksContent } from "@/modules/activities/services/fillInBlanksService";

interface Props { slug?: string }

interface BlankDraft extends FillInBlanksBlank {
  answersText: string;
  optionsText: string;
}

type Difficulty = "EASY" | "MEDIUM" | "HARD";
type AiDifficulty = "easy" | "medium" | "hard";

const fieldClass = "mt-1 min-h-11 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring";
const invalidFieldClass = "border-red-500 focus-visible:outline-red-600";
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
      id,
      startOffset,
      endOffset,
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

function getApiError(error: unknown): { message: string; field?: string } {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as {
      error?: { message?: string; details?: Array<{ field?: string; message?: string }> };
      message?: string;
    } | undefined;
    const detail = data?.error?.details?.find((item) => Boolean(item.field));
    return {
      message: data?.error?.message ?? detail?.message ?? data?.message ?? "Não foi possível concluir a operação.",
      ...(detail?.field ? { field: detail.field } : {}),
    };
  }
  return { message: error instanceof Error ? error.message : "Não foi possível concluir a operação." };
}

export function FillInBlanksEditor({ slug }: Readonly<Props>) {
  const router = useRouter();
  const textRef = useRef<HTMLTextAreaElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const answerRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const topicRef = useRef<HTMLInputElement>(null);
  const objectiveRef = useRef<HTMLInputElement>(null);
  const aiButtonRef = useRef<HTMLButtonElement>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [difficulty, setDifficulty] = useState<Difficulty>("MEDIUM");
  const [instructions, setInstructions] = useState("Complete as lacunas do texto.");
  const [text, setText] = useState("");
  const [blanks, setBlanks] = useState<BlankDraft[]>([]);
  const [selection, setSelection] = useState({ start: 0, end: 0, value: "" });
  const [cover, setCover] = useState<ActivityCoverSelection | null>(null);
  const [topic, setTopic] = useState("");
  const [objective, setObjective] = useState("");
  const [wordCount, setWordCount] = useState(180);
  const [gradeLevel, setGradeLevel] = useState("");
  const [aiDifficulty, setAiDifficulty] = useState<AiDifficulty>("medium");
  const [showAiModal, setShowAiModal] = useState(false);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [invalidFields, setInvalidFields] = useState<string[]>([]);

  useEffect(() => {
    async function load(activitySlug: string): Promise<void> {
      try {
        const data = await fillInBlanksService.get(activitySlug);
        setName(data.version.name);
        setDescription(data.version.description ?? "");
        setDifficulty(data.version.difficulty);
        setInstructions(data.version.content.instructions);
        setText(data.version.content.text);
        setBlanks(data.version.content.blanks.map(toDraft));
        setCover(data.coverMediaAssetId && data.coverImageUrl
          ? { id: data.coverMediaAssetId, publicUrl: data.coverImageUrl, altText: data.coverAltText ?? data.version.name }
          : null);
      } catch (caught: unknown) {
        setError(getApiError(caught).message);
      }
    }
    if (typeof slug === "string" && router.isReady) void load(slug);
  }, [router.isReady, slug]);

  useEffect(() => {
    if (!showAiModal) return;
    topicRef.current?.focus();
    function handleKeyDown(event: KeyboardEvent): void {
      if (event.key === "Escape" && !loading) setShowAiModal(false);
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [showAiModal, loading]);

  function focusField(field: string): void {
    const normalized = field.toLocaleLowerCase("pt-BR");
    const target = normalized.includes("name") || normalized.includes("title") ? nameRef.current
      : normalized.includes("text") ? textRef.current
      : normalized.includes("answer") || normalized.includes("blank") ? answerRefs.current[blanks[0]?.id ?? ""]
      : normalized.includes("topic") ? topicRef.current
      : normalized.includes("objective") ? objectiveRef.current
      : nameRef.current;
    target?.focus();
    target?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  function handleTextChange(value: string): void {
    setText(value);
    setBlanks([]);
    setInvalidFields((current) => current.filter((field) => field !== "text"));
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
      setInvalidFields(["text"]);
      focusField("text");
      return;
    }
    if (blanks.some((blank) => selection.start < blank.endOffset && selection.end > blank.startOffset)) {
      setError("O trecho selecionado se sobrepõe a outra lacuna.");
      setInvalidFields(["text"]);
      focusField("text");
      return;
    }
    const answer = value.trim();
    setBlanks((current) => [...current, {
      id: crypto.randomUUID(),
      startOffset: selection.start,
      endOffset: selection.end,
      answers: [answer],
      options: [],
      answersText: answer,
      optionsText: "",
    }].sort((a, b) => a.startOffset - b.startOffset));
    setError("");
    setInvalidFields([]);
    setSelection({ start: 0, end: 0, value: "" });
  }

  function updateBlank(id: string, field: "answersText" | "optionsText", value: string): void {
    setBlanks((current) => current.map((blank) => blank.id === id ? { ...blank, [field]: value } : blank));
    if (field === "answersText" && value.trim()) {
      setInvalidFields((current) => current.filter((item) => item !== `answer:${id}`));
    }
  }

  function openAiModal(): void {
    setError("");
    setInvalidFields([]);
    setShowAiModal(true);
  }

  async function generateText(): Promise<void> {
    if (topic.trim().length < 2) {
      setError("Informe o tema da atividade.");
      focusField("topic");
      return;
    }
    if (objective.trim().length < 2) {
      setError("Informe o objetivo pedagógico.");
      focusField("objective");
      return;
    }
    if (!Number.isInteger(wordCount) || wordCount < 50 || wordCount > 600) {
      setError("A quantidade de palavras deve ficar entre 50 e 600.");
      return;
    }
    setLoading(true);
    setError("");
    setNotice("");
    try {
      const generated = await fillInBlanksService.generateText({
        topic: topic.trim(),
        objective: objective.trim(),
        wordCount,
        difficulty: aiDifficulty,
        ...(gradeLevel.trim() ? { gradeLevel: gradeLevel.trim() } : {}),
      });
      const generatedBlanks: BlankDraft[] = [];
      for (const suggestion of generated.blanks) {
        const found = findOccurrences(generated.text, suggestion.answer, generatedBlanks);
        if (!found) continue;
        const expected = generated.text.slice(found.startOffset, found.endOffset);
        const answers = [...new Map([expected, ...suggestion.alternatives].map((answer) => [answer.trim().toLocaleLowerCase("pt-BR"), answer.trim()] as const)).values()];
        generatedBlanks.push({
          id: crypto.randomUUID(),
          ...found,
          answers,
          options: [],
          answersText: answers.join(", "),
          optionsText: "",
        });
      }
      if (generatedBlanks.length === 0) {
        setError("A IA gerou um texto sem lacunas válidas. Tente novamente com outro tema ou objetivo.");
        return;
      }
      setName((current) => current || generated.title);
      setText(generated.text);
      setBlanks(generatedBlanks.sort((a, b) => a.startOffset - b.startOffset));
      setInvalidFields([]);
      setShowAiModal(false);
      setNotice(`Texto gerado com ${generatedBlanks.length} lacunas. Revise as respostas antes de salvar.`);
      aiButtonRef.current?.focus();
    } catch (caught: unknown) {
      setError(getApiError(caught).message);
    } finally {
      setLoading(false);
    }
  }

  async function save(): Promise<void> {
    setError("");
    setNotice("");
    const missing: string[] = [];
    if (!name.trim()) missing.push("name");
    if (!text.trim()) missing.push("text");
    if (blanks.length === 0) missing.push("blanks");
    const content = toContent(text, instructions, blanks);
    content.blanks.forEach((blank) => {
      if (blank.answers.length === 0) missing.push(`answer:${blank.id}`);
    });
    if (missing.length > 0) {
      setInvalidFields(missing);
      const first = missing[0] ?? "name";
      setError(first === "name" ? "Informe o título da atividade."
        : first === "text" ? "Informe o texto da atividade."
        : first === "blanks" ? "Crie pelo menos uma lacuna no texto."
        : "Cada lacuna precisa ter pelo menos uma resposta correta.");
      focusField(first === "answer" || first.startsWith("answer:") ? "answer" : first);
      if (first.startsWith("answer:")) {
        const target = answerRefs.current[first.slice("answer:".length)];
        target?.focus();
        target?.scrollIntoView({ behavior: "smooth", block: "center" });
      }
      return;
    }
    setSaving(true);
    try {
      const input = {
        name: name.trim(),
        description: description.trim(),
        difficulty,
        coverMediaAssetId: cover?.id ?? null,
        content,
      };
      if (slug) {
        await fillInBlanksService.edit(slug, input);
        setNotice("Atividade atualizada com sucesso.");
      } else {
        const created = await fillInBlanksService.create(input);
        await router.push(`/teacher/activities/fill-in-blanks/${encodeURIComponent(created.activity.slug)}/edit`);
      }
    } catch (caught: unknown) {
      const apiError = getApiError(caught);
      setError(apiError.message);
      if (apiError.field) {
        const field = apiError.field.toLocaleLowerCase("pt-BR");
        const mapped = field.includes("content.text") ? "text" : field.includes("name") ? "name" : field.includes("content.blanks") ? "answer" : "name";
        setInvalidFields([mapped]);
        focusField(mapped);
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <RoleBasedLayout area="teacher" allowedRoles={["TEACHER", "ADMIN"]} title={slug ? "Editar Fill in the Blanks" : "Nova atividade Fill in the Blanks"} description="Crie textos com lacunas para seus alunos completarem.">
      <main className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6">
        <div className="mb-5 flex justify-end">
          <Link href="/teacher/activities" className="text-sm font-semibold text-primary underline">Voltar às atividades</Link>
        </div>

        <section className="grid gap-4 rounded-2xl border border-border bg-surface p-4 sm:grid-cols-2 sm:p-6">
          <div>
            <label htmlFor="fill-blanks-name" className="text-sm font-medium text-dark">Título *</label>
            <input id="fill-blanks-name" ref={nameRef} value={name} onChange={(event) => setName(event.target.value)} maxLength={120} className={`${fieldClass} ${invalidFields.includes("name") ? invalidFieldClass : ""}`} aria-invalid={invalidFields.includes("name")} required />
          </div>
          <div>
            <label htmlFor="fill-blanks-difficulty" className="text-sm font-medium text-dark">Dificuldade</label>
            <select id="fill-blanks-difficulty" value={difficulty} onChange={(event) => setDifficulty(event.target.value as Difficulty)} className={fieldClass}>
              <option value="EASY">Fácil</option><option value="MEDIUM">Média</option><option value="HARD">Difícil</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="fill-blanks-description" className="text-sm font-medium text-dark">Descrição</label>
            <input id="fill-blanks-description" value={description} onChange={(event) => setDescription(event.target.value)} maxLength={2000} className={fieldClass} />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="fill-blanks-instructions" className="text-sm font-medium text-dark">Instruções para o aluno</label>
            <input id="fill-blanks-instructions" value={instructions} onChange={(event) => setInstructions(event.target.value)} maxLength={2000} className={fieldClass} />
          </div>
        </section>

        <div className="mt-5">
          <ActivityCoverSelector value={cover} onChange={setCover} disabled={saving} />
        </div>

        <section className="mt-5 rounded-2xl border border-border bg-surface p-4 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-semibold text-dark">Texto da atividade</h2>
              <p className="mt-1 text-sm text-muted">Cole um texto ou gere um conteúdo com lacunas usando IA.</p>
            </div>
            <button ref={aiButtonRef} type="button" onClick={openAiModal} className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-primary px-3 text-sm font-semibold text-primary focus-visible:outline-2 focus-visible:outline-focus-ring">
              <Sparkles size={16} aria-hidden="true" /> Criar com IA
            </button>
          </div>
          <label htmlFor="fill-blanks-text" className="mt-4 block text-sm font-medium text-dark">Texto *</label>
          <textarea id="fill-blanks-text" ref={textRef} value={text} onChange={(event) => handleTextChange(event.target.value)} onSelect={captureSelection} onKeyUp={captureSelection} rows={10} maxLength={4096} className={`${fieldClass} min-h-64 resize-y leading-7 ${invalidFields.includes("text") ? invalidFieldClass : ""}`} aria-invalid={invalidFields.includes("text")} />
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-muted">{text.length}/4096 caracteres · {blanks.length} lacunas</span>
            <button type="button" onMouseDown={(event) => event.preventDefault()} onClick={addSelectedBlank} className={buttonClass}>Transformar seleção em lacuna</button>
          </div>
        </section>

        <section className="mt-5 rounded-2xl border border-border bg-surface p-4 sm:p-6">
          <h2 className="font-semibold text-dark">Configuração das lacunas</h2>
          {blanks.length === 0 ? <p className="mt-3 text-sm text-muted">Nenhuma lacuna criada. Selecione um trecho do texto ou gere as lacunas com IA.</p> : <div className="mt-4 space-y-4">
            {blanks.map((blank, index) => <article key={blank.id} className="rounded-xl border border-border p-3 sm:p-4">
              <div className="flex items-start justify-between gap-3">
                <div><p className="text-xs font-semibold uppercase text-muted">Lacuna {index + 1}</p><p className="mt-1 font-medium text-dark">“{text.slice(blank.startOffset, blank.endOffset)}”</p></div>
                <button type="button" onClick={() => setBlanks((current) => current.filter((item) => item.id !== blank.id))} aria-label={`Remover lacuna ${index + 1}`} className="rounded-lg p-2 text-red-600 focus-visible:outline-2 focus-visible:outline-focus-ring"><Trash2 size={18} aria-hidden="true" /></button>
              </div>
              <label htmlFor={`fill-blank-answers-${blank.id}`} className="mt-3 block text-sm font-medium text-dark">Respostas corretas (separe por vírgula) *</label>
              <input id={`fill-blank-answers-${blank.id}`} ref={(element) => { answerRefs.current[blank.id] = element; }} value={blank.answersText} onChange={(event) => updateBlank(blank.id, "answersText", event.target.value)} className={`${fieldClass} ${invalidFields.includes(`answer:${blank.id}`) ? invalidFieldClass : ""}`} aria-invalid={invalidFields.includes(`answer:${blank.id}`)} />
              <label htmlFor={`fill-blank-options-${blank.id}`} className="mt-3 block text-sm font-medium text-dark">Opções adicionais do combo box (opcional; as respostas corretas também aparecem automaticamente. Se vazio, o aluno digitará a resposta)</label>
              <input id={`fill-blank-options-${blank.id}`} value={blank.optionsText} onChange={(event) => updateBlank(blank.id, "optionsText", event.target.value)} className={fieldClass} placeholder="Alternativa 1, Alternativa 2, Alternativa 3" />
            </article>)}
          </div>}
        </section>

        {error && <p role="alert" className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        {notice && <p role="status" className="mt-4 rounded-lg border border-blue-200 bg-blue-50 p-3 text-sm text-blue-800">{notice}</p>}
        <div className="mt-6 flex justify-end"><button type="button" disabled={saving} onClick={() => void save()} className={buttonClass}>{saving ? "Salvando..." : slug ? "Salvar alterações" : "Criar atividade"}</button></div>
      </main>

      {showAiModal && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center overflow-y-auto bg-black/60 p-3 sm:p-6" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !loading) setShowAiModal(false); }}>
          <section role="dialog" aria-modal="true" aria-labelledby="fill-blanks-ai-title" className="my-4 max-h-[calc(100dvh-2rem)] w-full max-w-2xl overflow-y-auto rounded-2xl border border-amber-200 bg-amber-50 p-5 shadow-xl sm:my-8 sm:p-7">
            <div className="flex items-start gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-yellow-300 text-gray-900"><Sparkles size={20} aria-hidden="true" /></span>
              <div className="min-w-0 flex-1">
                <h2 id="fill-blanks-ai-title" className="text-lg font-semibold text-dark">Criar texto com IA</h2>
                <p className="mt-1 text-sm leading-6 text-muted">Informe o tema e o objetivo pedagógico para gerar o texto e as lacunas automaticamente.</p>
              </div>
              <button type="button" onClick={() => setShowAiModal(false)} disabled={loading} aria-label="Fechar gerador de IA" className="inline-flex size-10 shrink-0 items-center justify-center rounded-lg text-muted hover:bg-amber-100 focus-visible:outline-2 focus-visible:outline-focus-ring disabled:opacity-50"><X size={20} aria-hidden="true" /></button>
            </div>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="fill-blanks-ai-topic" className="block text-sm font-medium text-dark">Tema *</label>
                <input id="fill-blanks-ai-topic" ref={topicRef} value={topic} onChange={(event) => setTopic(event.target.value)} maxLength={160} className={fieldClass} required />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="fill-blanks-ai-objective" className="block text-sm font-medium text-dark">Objetivo pedagógico *</label>
                <input id="fill-blanks-ai-objective" ref={objectiveRef} value={objective} onChange={(event) => setObjective(event.target.value)} maxLength={500} className={fieldClass} required />
              </div>
              <div>
                <label htmlFor="fill-blanks-ai-words" className="block text-sm font-medium text-dark">Quantidade aproximada de palavras</label>
                <input id="fill-blanks-ai-words" type="number" min={50} max={600} step={10} value={wordCount} onChange={(event) => setWordCount(Number(event.target.value))} className={fieldClass} />
              </div>
              <div>
                <label htmlFor="fill-blanks-ai-difficulty" className="block text-sm font-medium text-dark">Dificuldade</label>
                <select id="fill-blanks-ai-difficulty" value={aiDifficulty} onChange={(event) => setAiDifficulty(event.target.value as AiDifficulty)} className={fieldClass}>
                  <option value="easy">Fácil</option><option value="medium">Média</option><option value="hard">Difícil</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="fill-blanks-ai-grade" className="block text-sm font-medium text-dark">Faixa escolar</label>
                <input id="fill-blanks-ai-grade" value={gradeLevel} onChange={(event) => setGradeLevel(event.target.value)} maxLength={80} className={fieldClass} />
              </div>
            </div>
            {error && <p role="alert" className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
            <div className="mt-5 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button type="button" onClick={() => setShowAiModal(false)} disabled={loading} className="inline-flex min-h-11 items-center justify-center rounded-xl border border-border bg-white px-5 py-2 text-sm font-semibold text-dark focus-visible:outline-2 focus-visible:outline-focus-ring disabled:opacity-50">Cancelar</button>
              <button type="button" onClick={() => void generateText()} disabled={loading || topic.trim().length < 2 || objective.trim().length < 2 || !Number.isInteger(wordCount) || wordCount < 50 || wordCount > 600} className={buttonClass}>
                {loading ? <><LoaderCircle size={17} className="animate-spin" aria-hidden="true" /> Gerando...</> : <><Sparkles size={17} aria-hidden="true" /> Gerar texto e lacunas</>}
              </button>
            </div>
          </section>
        </div>
      )}
    </RoleBasedLayout>
  );
}
