import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/router";
import axios from "axios";
import Link from "next/link";
import { CheckCircle2, LoaderCircle, Sparkles, Trash2, X } from "lucide-react";
import { RoleBasedLayout } from "@/components/layout/RoleBasedLayout";
import { useTranslation } from "@/hooks/useTranslation";
import { getFillInBlanksCopy } from "@/modules/activities/i18n/fillInBlanksTranslations";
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

function toContent(text: string, instructions: string, blanks: BlankDraft[], defaultInstructions: string): FillInBlanksContent {
  return {
    language: "pt-BR",
    instructions: instructions.trim() || defaultInstructions,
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

function getApiError(error: unknown, fallbackMessage: string): { message: string; field?: string } {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as {
      error?: { code?: string; message?: string; details?: Array<{ field?: string; message?: string }> };
      message?: string;
    } | undefined;
    const details = data?.error?.details ?? [];
    const validationLines = details
      .filter((item) => Boolean(item.field || item.message))
      .map((item) => [item.field, item.message].filter(Boolean).join(": "));
    const detail = details.find((item) => Boolean(item.field));
    const isValidationError = data?.error?.code === "VALIDATION_ERROR";
    return {
      message: isValidationError && validationLines.length > 0
        ? [data?.error?.message ?? fallbackMessage, ...validationLines].join("\\n")
        : data?.error?.message ?? data?.message ?? fallbackMessage,
      ...(detail?.field ? { field: detail.field } : {}),
    };
  }
  return { message: error instanceof Error ? error.message : fallbackMessage };
}

export function FillInBlanksEditor({ slug }: Readonly<Props>) {
  const router = useRouter();
  const { locale } = useTranslation();
  const copy = getFillInBlanksCopy(locale);
  const textRef = useRef<HTMLTextAreaElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const answerRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const topicRef = useRef<HTMLInputElement>(null);
  const objectiveRef = useRef<HTMLInputElement>(null);
  const aiButtonRef = useRef<HTMLButtonElement>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [difficulty, setDifficulty] = useState<Difficulty>("MEDIUM");
  const [instructions, setInstructions] = useState(copy.defaultInstructions);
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
  const [generatedDraft, setGeneratedDraft] = useState<{ title: string; text: string; blanks: BlankDraft[] } | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedSlug, setSavedSlug] = useState("");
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
        setError(getApiError(caught, copy.operationFailed).message);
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
    setNotice(copy.textChanged);
  }

  function captureSelection(): void {
    const field = textRef.current;
    if (!field) return;
    setSelection({ start: field.selectionStart, end: field.selectionEnd, value: field.value.slice(field.selectionStart, field.selectionEnd) });
  }

  function addSelectedBlank(): void {
    const value = selection.value;
    if (!value.trim() || selection.end <= selection.start) {
      setError(copy.selectTextFirst);
      setInvalidFields(["text"]);
      focusField("text");
      return;
    }
    if (blanks.some((blank) => selection.start < blank.endOffset && selection.end > blank.startOffset)) {
      setError(copy.overlappingBlank);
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
    setGeneratedDraft(null);
    setShowAiModal(true);
  }

  async function generateText(): Promise<void> {
    if (topic.trim().length < 2) {
      setError(copy.topicRequired);
      focusField("topic");
      return;
    }
    if (objective.trim().length < 2) {
      setError(copy.objectiveRequired);
      focusField("objective");
      return;
    }
    if (!Number.isInteger(wordCount) || wordCount < 50 || wordCount > 600) {
      setError(copy.wordCountInvalid);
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
        const answers = [expected];
        generatedBlanks.push({
          id: crypto.randomUUID(),
          ...found,
          answers,
          options: [],
          answersText: answers.join(", "),
          optionsText: "",
        });
      }
      if (generatedBlanks.length !== generated.blanks.length) {
        setError(copy.aiInvalidBlanks);
        return;
      }
      if (generatedBlanks.length === 0) {
        setError(copy.aiNoBlanks);
        return;
      }
      setGeneratedDraft({ title: generated.title, text: generated.text, blanks: generatedBlanks.sort((a, b) => a.startOffset - b.startOffset) });
    } catch (caught: unknown) {
      setError(getApiError(caught, copy.operationFailed).message);
    } finally {
      setLoading(false);
    }
  }

  function applyGeneratedText(): void {
    if (!generatedDraft) return;
    setName((current) => current || generatedDraft.title);
    setText(generatedDraft.text);
    setBlanks(generatedDraft.blanks);
    setInvalidFields([]);
    setGeneratedDraft(null);
    setShowAiModal(false);
    setNotice(copy.generatedNotice(generatedDraft.blanks.length));
    aiButtonRef.current?.focus();
  }

  async function save(): Promise<void> {
    setError("");
    setNotice("");
    const missing: string[] = [];
    if (!name.trim()) missing.push("name");
    if (!text.trim()) missing.push("text");
    if (blanks.length === 0) missing.push("blanks");
    const content = toContent(text, instructions, blanks, copy.defaultInstructions);
    content.blanks.forEach((blank) => {
      if (blank.answers.length === 0) missing.push(`answer:${blank.id}`);
    });
    if (missing.length > 0) {
      setInvalidFields(missing);
      const first = missing[0] ?? "name";
      setError(first === "name" ? copy.titleRequired
        : first === "text" ? copy.textRequired
        : first === "blanks" ? copy.createOneBlank
        : copy.answerRequired);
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
        setNotice(copy.updated);
      } else {
        const created = await fillInBlanksService.create(input);
        setSavedSlug(created.activity.slug);
      }
    } catch (caught: unknown) {
      const apiError = getApiError(caught, copy.operationFailed);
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
    <RoleBasedLayout
      area="teacher"
      allowedRoles={["TEACHER", "ADMIN"]}
      title={slug ? copy.editTitle : copy.newTitle}
      description={copy.description}
      titleActions={
        <Link
          href="/teacher/activities"
          className="inline-flex min-h-10 shrink-0 items-center gap-2 rounded-xl border border-border bg-surface px-3 text-sm font-semibold text-dark transition hover:bg-background focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
        >
          {copy.backToActivities}
        </Link>
      }
    >
      {savedSlug ? (
        <section className="rounded-2xl border border-green-200 bg-green-50 p-5" role="status">
          <div className="flex items-start gap-3">
            <CheckCircle2 aria-hidden="true" className="mt-0.5 text-green-700" size={22} />
            <div>
              <h2 className="font-semibold text-green-900">Atividade salva com sucesso!</h2>
              <p className="mt-1 text-sm leading-6 text-green-800">A atividade foi criada como rascunho e está disponível na sua lista de atividades.</p>
              <Link href="/teacher/activities" className="mt-3 inline-flex min-h-10 items-center rounded-lg bg-white px-4 text-sm font-semibold text-green-900 ring-1 ring-green-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring">
                Ver minhas atividades
              </Link>
            </div>
          </div>
        </section>
      ) : (
      <>
      <main className="w-full px-0 py-2">

        <section className="grid gap-4 rounded-2xl border border-border bg-surface p-4 sm:grid-cols-2 sm:p-6">
          <div>
            <label htmlFor="fill-blanks-name" className="text-sm font-medium text-dark">{copy.title}</label>
            <input id="fill-blanks-name" ref={nameRef} value={name} onChange={(event) => setName(event.target.value)} maxLength={120} className={`${fieldClass} ${invalidFields.includes("name") ? invalidFieldClass : ""}`} aria-invalid={invalidFields.includes("name")} required />
          </div>
          <div>
            <label htmlFor="fill-blanks-difficulty" className="text-sm font-medium text-dark">{copy.difficulty}</label>
            <select id="fill-blanks-difficulty" value={difficulty} onChange={(event) => setDifficulty(event.target.value as Difficulty)} className={fieldClass}>
              <option value="EASY">{copy.easy}</option><option value="MEDIUM">{copy.medium}</option><option value="HARD">{copy.hard}</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="fill-blanks-description" className="text-sm font-medium text-dark">{copy.descriptionLabel}</label>
            <input id="fill-blanks-description" value={description} onChange={(event) => setDescription(event.target.value)} maxLength={2000} className={fieldClass} />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="fill-blanks-instructions" className="text-sm font-medium text-dark">{copy.instructions}</label>
            <input id="fill-blanks-instructions" value={instructions} onChange={(event) => setInstructions(event.target.value)} maxLength={2000} className={fieldClass} />
          </div>
        </section>

        <div className="mt-5">
          <ActivityCoverSelector value={cover} onChange={setCover} disabled={saving} />
        </div>

        <section className="mt-5 rounded-2xl border border-border bg-surface p-4 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-semibold text-dark">{copy.activityText}</h2>
              <p className="mt-1 text-sm text-muted">{copy.activityTextHint}</p>
            </div>
            <button ref={aiButtonRef} type="button" onClick={openAiModal} className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-primary px-3 text-sm font-semibold text-primary focus-visible:outline-2 focus-visible:outline-focus-ring">
              <Sparkles size={16} aria-hidden="true" /> {copy.createWithAi}
            </button>
          </div>
          <label htmlFor="fill-blanks-text" className="mt-4 block text-sm font-medium text-dark">{copy.text}</label>
          <textarea id="fill-blanks-text" ref={textRef} value={text} onChange={(event) => handleTextChange(event.target.value)} onSelect={captureSelection} onKeyUp={captureSelection} rows={10} maxLength={4096} className={`${fieldClass} min-h-64 resize-y leading-7 ${invalidFields.includes("text") ? invalidFieldClass : ""}`} aria-invalid={invalidFields.includes("text")} />
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-muted">{copy.characterCount(text.length, blanks.length)}</span>
            <button type="button" onMouseDown={(event) => event.preventDefault()} onClick={addSelectedBlank} className={buttonClass}>{copy.selectionToBlank}</button>
          </div>
        </section>

        <section className="mt-5 rounded-2xl border border-border bg-surface p-4 sm:p-6">
          <h2 className="font-semibold text-dark">{copy.blankSettings}</h2>
          {blanks.length === 0 ? <p className="mt-3 text-sm text-muted">{copy.noBlanks}</p> : <div className="mt-4 space-y-4">
            {blanks.map((blank, index) => <article key={blank.id} className="rounded-xl border border-border p-3 sm:p-4">
              <div className="flex items-start justify-between gap-3">
                <div><p className="text-xs font-semibold uppercase text-muted">{copy.blank} {index + 1}</p><p className="mt-1 font-medium text-dark">“{text.slice(blank.startOffset, blank.endOffset)}”</p></div>
                <button type="button" onClick={() => setBlanks((current) => current.filter((item) => item.id !== blank.id))} aria-label={`${copy.removeBlank} ${index + 1}`} className="rounded-lg p-2 text-red-600 focus-visible:outline-2 focus-visible:outline-focus-ring"><Trash2 size={18} aria-hidden="true" /></button>
              </div>
              <label htmlFor={`fill-blank-answers-${blank.id}`} className="mt-3 block text-sm font-medium text-dark">{copy.correctAnswers}</label>
              <input id={`fill-blank-answers-${blank.id}`} ref={(element) => { answerRefs.current[blank.id] = element; }} value={blank.answersText} onChange={(event) => updateBlank(blank.id, "answersText", event.target.value)} className={`${fieldClass} ${invalidFields.includes(`answer:${blank.id}`) ? invalidFieldClass : ""}`} aria-invalid={invalidFields.includes(`answer:${blank.id}`)} />
              <label htmlFor={`fill-blank-options-${blank.id}`} className="mt-3 block text-sm font-medium text-dark">{copy.extraOptions}</label>
              <input id={`fill-blank-options-${blank.id}`} value={blank.optionsText} onChange={(event) => updateBlank(blank.id, "optionsText", event.target.value)} className={fieldClass} placeholder={copy.optionsPlaceholder} />
            </article>)}
          </div>}
        </section>

        {error && <p role="alert" className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        {notice && <p role="status" className="mt-4 rounded-lg border border-blue-200 bg-blue-50 p-3 text-sm text-blue-800">{notice}</p>}
        <div className="mt-6 flex justify-end"><button type="button" disabled={saving} onClick={() => void save()} className={buttonClass}>{saving ? copy.saving : slug ? copy.saveChanges : copy.createActivity}</button></div>
      </main>

      {showAiModal && (
        <div className="fixed inset-0 z-70 flex items-center justify-center overflow-y-auto bg-black/60 p-3 sm:p-6" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !loading) setShowAiModal(false); }}>
          <section role="dialog" aria-modal="true" aria-labelledby="fill-blanks-ai-title" className="my-4 max-h-[calc(100dvh-2rem)] w-full max-w-2xl overflow-y-auto rounded-2xl border border-amber-200 bg-amber-50 p-5 shadow-xl sm:my-8 sm:p-7">
            <div className="flex items-start gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-yellow-300 text-gray-900"><Sparkles size={20} aria-hidden="true" /></span>
              <div className="min-w-0 flex-1">
                <h2 id="fill-blanks-ai-title" className="text-lg font-semibold text-dark">{copy.aiTitle}</h2>
                <p className="mt-1 text-sm leading-6 text-muted">{copy.aiDescription}</p>
              </div>
              <button type="button" onClick={() => setShowAiModal(false)} disabled={loading} aria-label={copy.closeAi} className="inline-flex size-10 shrink-0 items-center justify-center rounded-lg text-muted hover:bg-amber-100 focus-visible:outline-2 focus-visible:outline-focus-ring disabled:opacity-50"><X size={20} aria-hidden="true" /></button>
            </div>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="fill-blanks-ai-topic" className="block text-sm font-medium text-dark">{copy.topic}</label>
                <input id="fill-blanks-ai-topic" ref={topicRef} value={topic} onChange={(event) => setTopic(event.target.value)} maxLength={160} className={fieldClass} required />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="fill-blanks-ai-objective" className="block text-sm font-medium text-dark">{copy.objective}</label>
                <input id="fill-blanks-ai-objective" ref={objectiveRef} value={objective} onChange={(event) => setObjective(event.target.value)} maxLength={500} className={fieldClass} required />
              </div>
              <div>
                <label htmlFor="fill-blanks-ai-words" className="block text-sm font-medium text-dark">{copy.wordCount}</label>
                <input id="fill-blanks-ai-words" type="number" min={50} max={600} step={10} value={wordCount} onChange={(event) => setWordCount(Number(event.target.value))} className={fieldClass} />
              </div>
              <div>
                <label htmlFor="fill-blanks-ai-difficulty" className="block text-sm font-medium text-dark">{copy.difficulty}</label>
                <select id="fill-blanks-ai-difficulty" value={aiDifficulty} onChange={(event) => setAiDifficulty(event.target.value as AiDifficulty)} className={fieldClass}>
                  <option value="easy">{copy.easy}</option><option value="medium">{copy.medium}</option><option value="hard">{copy.hard}</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="fill-blanks-ai-grade" className="block text-sm font-medium text-dark">{copy.gradeLevel}</label>
                <input id="fill-blanks-ai-grade" value={gradeLevel} onChange={(event) => setGradeLevel(event.target.value)} maxLength={80} className={fieldClass} />
              </div>
            </div>
            {generatedDraft && (
              <div className="mt-5 rounded-xl border border-amber-200 bg-white p-4 sm:p-5">
                <h3 className="font-semibold text-dark">{generatedDraft.title}</h3>
                <p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-dark">{generatedDraft.text}</p>
                <div className="mt-4 rounded-lg bg-amber-50 p-3">
                  <p className="text-sm font-semibold text-dark">{copy.previewBlanks}</p>
                  <ul className="mt-2 flex flex-wrap gap-2">
                    {generatedDraft.blanks.map((blank, index) => (
                      <li key={blank.id} className="rounded-full border border-amber-200 bg-white px-3 py-1 text-sm text-dark">
                        {index + 1}. {generatedDraft.text.slice(blank.startOffset, blank.endOffset)}
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="mt-5 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                  <button type="button" onClick={() => setGeneratedDraft(null)} className="inline-flex min-h-11 items-center justify-center rounded-xl border border-border bg-white px-5 py-2 text-sm font-semibold text-dark focus-visible:outline-2 focus-visible:outline-focus-ring">{copy.regenerateOrCancel}</button>
                  <button type="button" onClick={applyGeneratedText} className={buttonClass}>{copy.confirmGeneratedText}</button>
                </div>
              </div>
            )}
            {error && <p role="alert" className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
            <div className="mt-5 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button type="button" onClick={() => setShowAiModal(false)} disabled={loading} className="inline-flex min-h-11 items-center justify-center rounded-xl border border-border bg-white px-5 py-2 text-sm font-semibold text-dark focus-visible:outline-2 focus-visible:outline-focus-ring disabled:opacity-50">{copy.cancel}</button>
              <button type="button" onClick={() => void generateText()} disabled={loading || topic.trim().length < 2 || objective.trim().length < 2 || !Number.isInteger(wordCount) || wordCount < 50 || wordCount > 600} className={buttonClass}>
                {loading ? <><LoaderCircle size={17} className="animate-spin" aria-hidden="true" /> {copy.generating}</> : <><Sparkles size={17} aria-hidden="true" /> {copy.generateText}</>}
              </button>
            </div>
          </section>
        </div>
      )}
      </>
      )}
    </RoleBasedLayout>
  );
}
