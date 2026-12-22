import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/router";
import axios from "axios";
import Link from "next/link";
import { CheckCircle2, LoaderCircle, Plus, Sparkles, Trash2, X } from "lucide-react";
import { RoleBasedLayout } from "@/components/layout/RoleBasedLayout";
import { useTranslation } from "@/hooks/useTranslation";
import { getFillInBlanksCopy } from "@/modules/activities/i18n/fillInBlanksTranslations";
import { ActivityCoverSelector } from "@/modules/activities/components/ActivityCoverSelector";
import { ListeningPassagePreview } from "@/modules/activities/components/ListeningPassagePreview";
import type { ActivityCoverSelection } from "@/modules/activities/components/ActivityCoverSelector";
import { fillInBlanksService } from "@/modules/activities/services/fillInBlanksService";
import type { FillInBlanksBlank, FillInBlanksContent, FillInBlanksText } from "@/modules/activities/services/fillInBlanksService";
import { AiSubscriptionPrompt, useAiSubscriptionAccess } from "@/modules/subscriptions/components/AiSubscriptionAccess";

interface Props { slug?: string }
interface BlankDraft extends FillInBlanksBlank { answersText: string; optionsText: string }
interface TextDraft extends FillInBlanksText { blanks: BlankDraft[] }
type Difficulty = "EASY" | "MEDIUM" | "HARD";
type AiDifficulty = "easy" | "medium" | "hard";
type AnswerMode = "TRADITIONAL" | "WORD_BANK";

const fieldClass = "mt-1 min-h-11 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring";
const buttonClass = "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary px-5 py-2 text-sm font-semibold text-white hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring disabled:cursor-not-allowed disabled:opacity-50";

function makeText(title = ""): TextDraft {
  return { id: crypto.randomUUID(), title, text: "", blanks: [] };
}
function toDraft(blank: FillInBlanksBlank): BlankDraft {
  return { ...blank, answersText: blank.answers.join(", "), optionsText: blank.options.join(", ") };
}
function parseList(value: string): string[] {
  return [...new Set(value.split(",").map((item) => item.trim()).filter(Boolean))];
}
function getApiError(error: unknown, fallback: string): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as { error?: { message?: string }; message?: string } | undefined;
    return data?.error?.message ?? data?.message ?? fallback;
  }
  return error instanceof Error ? error.message : fallback;
}
function findOccurrences(text: string, answer: string, used: BlankDraft[]): { startOffset: number; endOffset: number } | null {
  const normalized = text.toLocaleLowerCase("pt-BR");
  const target = answer.toLocaleLowerCase("pt-BR");
  let from = 0;
  while (from < normalized.length) {
    const startOffset = normalized.indexOf(target, from);
    if (startOffset < 0) return null;
    const endOffset = startOffset + answer.length;
    if (!used.some((blank) => startOffset < blank.endOffset && endOffset > blank.startOffset)) return { startOffset, endOffset };
    from = endOffset;
  }
  return null;
}

export function FillInBlanksEditor({ slug }: Readonly<Props>) {
  const router = useRouter();
  const { t, locale } = useTranslation();
  const { canUseAi, isCheckingAiAccess } = useAiSubscriptionAccess();
  const copy = getFillInBlanksCopy(locale);
  const isPortuguese = locale === "pt-BR";
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [difficulty, setDifficulty] = useState<Difficulty>("MEDIUM");
  const [instructions, setInstructions] = useState(copy.defaultInstructions);
  const [answerMode, setAnswerMode] = useState<AnswerMode>("TRADITIONAL");
  const [texts, setTexts] = useState<TextDraft[]>([makeText()]);
  const [cover, setCover] = useState<ActivityCoverSelection | null>(null);
  const [topic, setTopic] = useState("");
  const [objective, setObjective] = useState("");
  const [wordCount, setWordCount] = useState(180);
  const [gradeLevel, setGradeLevel] = useState("");
  const [aiDifficulty, setAiDifficulty] = useState<AiDifficulty>("medium");
  const [aiTargetTextId, setAiTargetTextId] = useState("");
  const [showAiModal, setShowAiModal] = useState(false);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedSlug, setSavedSlug] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const textRefs = useRef<Record<string, HTMLTextAreaElement | null>>({});
  const selectionRefs = useRef<Record<string, { start: number; end: number; value: string }>>({});
  const nameRef = useRef<HTMLInputElement>(null);
  const aiTopicRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    async function load(activitySlug: string): Promise<void> {
      try {
        const data = await fillInBlanksService.get(activitySlug);
        const content = data.version.content as FillInBlanksContent & { text?: string; blanks?: FillInBlanksBlank[] };
        const normalizedTexts = content.texts ?? [{
          id: "text-1",
          title: "",
          text: content.text ?? "",
          blanks: content.blanks ?? [],
        }];
        setName(data.version.name);
        setDescription(data.version.description ?? "");
        setDifficulty(data.version.difficulty);
        setInstructions(content.instructions);
        setAnswerMode(content.answerMode ?? "TRADITIONAL");
        setTexts(normalizedTexts.map((item) => ({ ...item, blanks: item.blanks.map(toDraft) })));
        setCover(data.coverMediaAssetId && data.coverImageUrl
          ? { id: data.coverMediaAssetId, publicUrl: data.coverImageUrl, altText: data.coverAltText ?? data.version.name }
          : null);
      } catch (caught: unknown) {
        setError(getApiError(caught, copy.operationFailed));
      }
    }
    if (typeof slug === "string" && router.isReady) void load(slug);
  }, [router.isReady, slug]);

  useEffect(() => {
    if (showAiModal) aiTopicRef.current?.focus();
  }, [showAiModal]);

  function updateText(textId: string, updater: (current: TextDraft) => TextDraft): void {
    setTexts((current) => current.map((item) => item.id === textId ? updater(item) : item));
  }
  function addText(): void {
    if (texts.length >= 10) return;
    setTexts((current) => [...current, makeText()]);
  }
  function removeText(textId: string): void {
    setTexts((current) => current.length > 1 ? current.filter((item) => item.id !== textId) : current);
  }
  function addSelectedBlank(textId: string): void {
    const selected = selectionRefs.current[textId];
    const text = texts.find((item) => item.id === textId);
    if (!selected?.value.trim() || !text || selected.end <= selected.start) {
      setError(isPortuguese ? "Selecione uma palavra ou expressão no texto." : "Select a word or phrase in the text.");
      return;
    }
    if (text.blanks.some((blank) => selected.start < blank.endOffset && selected.end > blank.startOffset)) {
      setError(copy.overlappingBlank);
      return;
    }
    const answer = selected.value.trim();
    updateText(textId, (current) => ({
      ...current,
      blanks: [...current.blanks, {
        id: crypto.randomUUID(), startOffset: selected.start, endOffset: selected.end,
        answers: [answer], options: [], answersText: answer, optionsText: "",
      }].sort((first, second) => first.startOffset - second.startOffset),
    }));
    setError("");
    selectionRefs.current[textId] = { start: 0, end: 0, value: "" };
  }
  function updateBlank(textId: string, blankId: string, field: "answersText" | "optionsText", value: string): void {
    updateText(textId, (item) => ({
      ...item,
      blanks: item.blanks.map((blank) => blank.id === blankId ? { ...blank, [field]: value } : blank),
    }));
  }
  async function generateText(): Promise<void> {
    if (topic.trim().length < 2 || objective.trim().length < 2) {
      setError(isPortuguese ? "Informe o tema e o objetivo pedagógico." : "Enter the topic and learning objective.");
      return;
    }
    if (!Number.isInteger(wordCount) || wordCount < 50 || wordCount > 600) {
      setError(copy.wordCountInvalid);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const generated = await fillInBlanksService.generateText({
        topic: topic.trim(), objective: objective.trim(), wordCount, difficulty: aiDifficulty,
        ...(gradeLevel.trim() ? { gradeLevel: gradeLevel.trim() } : {}),
      });
      const generatedBlanks: BlankDraft[] = [];
      for (const suggestion of generated.blanks) {
        const found = findOccurrences(generated.text, suggestion.answer, generatedBlanks);
        if (!found) continue;
        const answer = generated.text.slice(found.startOffset, found.endOffset);
        generatedBlanks.push({
          id: crypto.randomUUID(), ...found, answers: [answer], options: [],
          answersText: answer, optionsText: "",
        });
      }
      if (generatedBlanks.length !== generated.blanks.length || generatedBlanks.length === 0) {
        setError(copy.aiInvalidBlanks);
        return;
      }
      const targetId = aiTargetTextId || texts[0]?.id;
      if (!targetId) return;
      updateText(targetId, (item) => ({ ...item, title: item.title || generated.title, text: generated.text, blanks: generatedBlanks }));
      setShowAiModal(false);
      setNotice(copy.generatedNotice(generatedBlanks.length));
    } catch (caught: unknown) {
      setError(getApiError(caught, copy.operationFailed));
    } finally {
      setLoading(false);
    }
  }
  async function save(): Promise<void> {
    setError("");
    const missingText = texts.find((item) => !item.text.trim() || item.blanks.length === 0);
    const missingAnswer = texts.some((item) => item.blanks.some((blank) => parseList(blank.answersText).length === 0));
    if (!name.trim()) {
      setError(copy.titleRequired);
      nameRef.current?.focus();
      return;
    }
    if (missingText) {
      setError(!missingText.text.trim() ? copy.textRequired : copy.createOneBlank);
      textRefs.current[missingText.id]?.focus();
      textRefs.current[missingText.id]?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    if (missingAnswer) {
      setError(copy.answerRequired);
      return;
    }
    const content: FillInBlanksContent = {
      language: "pt-BR",
      instructions: instructions.trim() || copy.defaultInstructions,
      answerMode,
      texts: texts.map((item) => ({
        id: item.id,
        title: item.title.trim(),
        text: item.text,
        blanks: item.blanks.map((blank) => ({
          id: blank.id,
          startOffset: blank.startOffset,
          endOffset: blank.endOffset,
          answers: parseList(blank.answersText),
          options: answerMode === "TRADITIONAL" ? parseList(blank.optionsText) : [],
        })),
      })),
    };
    setSaving(true);
    try {
      const input = { name: name.trim(), description: description.trim(), difficulty, coverMediaAssetId: cover?.id ?? null, content };
      if (slug) {
        await fillInBlanksService.edit(slug, input);
        setNotice(copy.updated);
      } else {
        const created = await fillInBlanksService.create(input);
        setSavedSlug(created.activity.slug);
      }
    } catch (caught: unknown) {
      setError(getApiError(caught, copy.operationFailed));
    } finally {
      setSaving(false);
    }
  }

  return (
    <RoleBasedLayout area="teacher" allowedRoles={["TEACHER", "ADMIN"]} title={slug ? copy.editTitle : copy.newTitle}
      description={copy.description}
      titleActions={<Link href="/teacher/activities" className="inline-flex min-h-10 items-center rounded-xl border border-border bg-surface px-3 text-sm font-semibold text-dark">{copy.backToActivities}</Link>}>
      {savedSlug ? (
        <section className="rounded-2xl border border-green-200 bg-green-50 p-5" role="status">
          <div className="flex items-start gap-3"><CheckCircle2 aria-hidden="true" className="mt-0.5 text-green-700" size={22} />
            <div><h2 className="font-semibold text-green-900">Atividade salva com sucesso!</h2>
              <p className="mt-1 text-sm text-green-800">A atividade foi criada como rascunho.</p>
              <Link href="/teacher/activities" className="mt-3 inline-flex min-h-10 items-center rounded-lg bg-white px-4 text-sm font-semibold text-green-900">Ver minhas atividades</Link>
            </div>
          </div>
        </section>
      ) : (
        <main className="w-full py-2">
          <section className="grid gap-4 rounded-2xl border border-border bg-surface p-4 sm:grid-cols-2 sm:p-6">
            <div><label htmlFor="fill-blanks-name" className="text-sm font-medium text-dark">{copy.title}</label>
              <input id="fill-blanks-name" ref={nameRef} value={name} onChange={(event) => setName(event.target.value)} maxLength={120} className={fieldClass} required /></div>
            <div><label htmlFor="fill-blanks-difficulty" className="text-sm font-medium text-dark">{copy.difficulty}</label>
              <select id="fill-blanks-difficulty" value={difficulty} onChange={(event) => setDifficulty(event.target.value as Difficulty)} className={fieldClass}>
                <option value="EASY">{copy.easy}</option><option value="MEDIUM">{copy.medium}</option><option value="HARD">{copy.hard}</option>
              </select></div>
            <div className="sm:col-span-2"><label htmlFor="fill-blanks-description" className="text-sm font-medium text-dark">{copy.descriptionLabel}</label>
              <input id="fill-blanks-description" value={description} onChange={(event) => setDescription(event.target.value)} maxLength={2000} className={fieldClass} /></div>
            <div className="sm:col-span-2"><label htmlFor="fill-blanks-instructions" className="text-sm font-medium text-dark">{copy.instructions}</label>
              <input id="fill-blanks-instructions" value={instructions} onChange={(event) => setInstructions(event.target.value)} maxLength={2000} className={fieldClass} /></div>
          </section>
          <div className="mt-5"><ActivityCoverSelector value={cover} onChange={setCover} disabled={saving} /></div>

          <section className="mt-5 rounded-2xl border border-border bg-surface p-4 sm:p-6">
            <h2 className="font-semibold text-dark">{isPortuguese ? "Modelo de resposta" : "Answer format"}</h2>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <label className="flex cursor-pointer gap-3 rounded-xl border border-border p-3">
                <input type="radio" name="answer-mode" value="TRADITIONAL" checked={answerMode === "TRADITIONAL"} onChange={() => setAnswerMode("TRADITIONAL")} className="mt-1" />
                <span><strong className="block text-sm text-dark">{isPortuguese ? "Tradicional" : "Traditional"}</strong>
                  <span className="mt-1 block text-sm text-muted">{isPortuguese ? "O aluno seleciona uma alternativa quando há opções cadastradas ou digita a resposta quando não há." : "Students choose from a dropdown when options are provided, or type the answer when there are none."}</span>
                </span>
              </label>
              <label className="flex cursor-pointer gap-3 rounded-xl border border-border p-3">
                <input type="radio" name="answer-mode" value="WORD_BANK" checked={answerMode === "WORD_BANK"} onChange={() => setAnswerMode("WORD_BANK")} className="mt-1" />
                <span><strong className="block text-sm text-dark">{isPortuguese ? "Banco de palavras" : "Word bank"}</strong>
                  <span className="mt-1 block text-sm text-muted">{isPortuguese ? "As respostas corretas formam um banco embaralhado. O aluno arrasta cada palavra para uma lacuna; cada texto tem seu próprio banco." : "Correct answers form a shuffled word bank. Students drag words into blanks; each passage has its own bank."}</span>
                </span>
              </label>
            </div>
          </section>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
            <div><h2 className="font-semibold text-dark">{copy.activityText}</h2><p className="text-sm text-muted">{isPortuguese ? "Adicione de 1 a 10 textos; cada texto possui suas próprias lacunas." : "Add 1 to 10 passages; each passage has its own blanks."}</p></div>
            <button type="button" onClick={addText} disabled={texts.length >= 10 || saving} className={buttonClass}><Plus size={16} />{isPortuguese ? "Adicionar texto" : "Add passage"} ({texts.length}/10)</button>
          </div>

          {texts.map((item, textIndex) => (
            <section key={item.id} className="mt-4 rounded-2xl border border-border bg-surface p-4 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="font-semibold text-dark">{isPortuguese ? "Texto" : "Passage"} {textIndex + 1}</h3>
                <div className="flex gap-2">
                  {isCheckingAiAccess ? <span role="status" className="text-xs text-muted">{t("subscription.loading")}</span> : canUseAi ? <button type="button" onClick={() => { setAiTargetTextId(item.id); setTopic(""); setObjective(""); setShowAiModal(true); }} className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-primary px-3 text-sm font-semibold text-primary"><Sparkles size={15} />{copy.createWithAi}</button> : <AiSubscriptionPrompt compact />}
                  <button type="button" onClick={() => removeText(item.id)} disabled={texts.length <= 1} aria-label={isPortuguese ? `Remover texto ${textIndex + 1}` : `Remove passage ${textIndex + 1}`} className="inline-flex min-h-9 items-center rounded-lg px-3 text-red-600 disabled:opacity-40"><Trash2 size={17} /></button>
                </div>
              </div>
              <label htmlFor={`fill-blanks-text-title-${item.id}`} className="mt-4 block text-sm font-medium text-dark">{isPortuguese ? "Título do texto (opcional)" : "Passage title (optional)"}</label>
              <input id={`fill-blanks-text-title-${item.id}`} value={item.title} onChange={(event) => updateText(item.id, (current) => ({ ...current, title: event.target.value }))} maxLength={120} className={fieldClass} />
              <label htmlFor={`fill-blanks-text-${item.id}`} className="mt-3 block text-sm font-medium text-dark">{copy.text}</label>
              <textarea id={`fill-blanks-text-${item.id}`} ref={(element) => { textRefs.current[item.id] = element; }} value={item.text}
                onChange={(event) => updateText(item.id, (current) => ({ ...current, text: event.target.value, blanks: [] }))}
                onSelect={(event) => { const field = event.currentTarget; selectionRefs.current[item.id] = { start: field.selectionStart, end: field.selectionEnd, value: field.value.slice(field.selectionStart, field.selectionEnd) }; }}
                rows={8} maxLength={4096} className={`${fieldClass} min-h-52 resize-y leading-7`} />
              <ListeningPassagePreview text={item.text} blanks={item.blanks} />
              <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs text-muted">{item.text.length}/4096 {isPortuguese ? "caracteres" : "characters"} · {item.blanks.length} {isPortuguese ? "lacunas" : "blanks"}</span>
                <button type="button" onMouseDown={(event) => event.preventDefault()} onClick={() => addSelectedBlank(item.id)} className="inline-flex min-h-10 items-center rounded-lg border border-primary px-3 text-sm font-semibold text-primary">{copy.selectionToBlank}</button>
              </div>
              <div className="mt-5 border-t border-border pt-4">
                <h4 className="font-semibold text-dark">{copy.blankSettings}</h4>
                {item.blanks.length === 0 ? <p className="mt-2 text-sm text-muted">{copy.noBlanks}</p> : item.blanks.map((blank, blankIndex) => (
                  <article key={blank.id} className="mt-3 rounded-xl border border-border p-3">
                    <div className="flex items-start justify-between gap-3"><div><p className="text-xs font-semibold uppercase text-muted">{copy.blank} {blankIndex + 1}</p><p className="mt-1 font-medium text-dark">“{item.text.slice(blank.startOffset, blank.endOffset)}”</p></div>
                      <button type="button" onClick={() => updateText(item.id, (current) => ({ ...current, blanks: current.blanks.filter((entry) => entry.id !== blank.id) }))} aria-label={`${copy.removeBlank} ${blankIndex + 1}`} className="rounded-lg p-2 text-red-600"><Trash2 size={17} /></button></div>
                    <label htmlFor={`fill-blank-answers-${blank.id}`} className="mt-3 block text-sm font-medium text-dark">{copy.correctAnswers}</label>
                    <input id={`fill-blank-answers-${blank.id}`} value={blank.answersText} onChange={(event) => updateBlank(item.id, blank.id, "answersText", event.target.value)} className={fieldClass} />
                    {answerMode === "TRADITIONAL" && <><label htmlFor={`fill-blank-options-${blank.id}`} className="mt-3 block text-sm font-medium text-dark">{copy.extraOptions}</label>
                      <input id={`fill-blank-options-${blank.id}`} value={blank.optionsText} onChange={(event) => updateBlank(item.id, blank.id, "optionsText", event.target.value)} className={fieldClass} placeholder={copy.optionsPlaceholder} /></>}
                  </article>
                ))}
              </div>
            </section>
          ))}
          {error && !showAiModal && <p role="alert" className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
          {notice && <p role="status" className="mt-4 rounded-lg border border-blue-200 bg-blue-50 p-3 text-sm text-blue-800">{notice}</p>}
          <div className="mt-6 flex justify-end"><button type="button" disabled={saving} onClick={() => void save()} className={buttonClass}>{saving ? copy.saving : slug ? copy.saveChanges : copy.createActivity}</button></div>
        </main>
      )}
      {showAiModal && canUseAi && <div className="fixed inset-0 z-70 flex items-center justify-center overflow-y-auto bg-black/60 p-3" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !loading) setShowAiModal(false); }}>
        <section role="dialog" aria-modal="true" aria-labelledby="fill-blanks-ai-title" className="my-4 max-h-[calc(100dvh-2rem)] w-full max-w-xl overflow-y-auto rounded-2xl bg-surface p-5 shadow-xl">
          <div className="flex items-center justify-between gap-3"><h2 id="fill-blanks-ai-title" className="text-lg font-semibold text-dark">{copy.aiTitle}</h2>
            <button type="button" onClick={() => setShowAiModal(false)} disabled={loading} aria-label={copy.closeAi} className="rounded-lg p-2"><X size={20} /></button></div>
          <p className="mt-2 text-sm text-muted">{copy.aiDescription}</p>
          <label htmlFor="fill-blanks-ai-topic" className="mt-4 block text-sm font-medium text-dark">{t("activity.ai.promptLabel")}</label>
          <textarea id="fill-blanks-ai-topic" ref={aiTopicRef} value={topic} onChange={(event) => setTopic(event.target.value)} rows={5} maxLength={4000} aria-describedby="fill-blanks-ai-topic-help" placeholder={t("activity.ai.promptPlaceholder")} className={`${fieldClass} min-h-32 resize-y`} />
          <p id="fill-blanks-ai-topic-help" className="mt-1 text-xs text-muted">{t("activity.ai.promptHint")}</p>
          <label htmlFor="fill-blanks-ai-objective" className="mt-3 block text-sm font-medium text-dark">{copy.objective}</label>
          <input id="fill-blanks-ai-objective" value={objective} onChange={(event) => setObjective(event.target.value)} className={fieldClass} />
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <div><label htmlFor="fill-blanks-ai-words" className="block text-sm font-medium text-dark">{copy.wordCount}</label><input id="fill-blanks-ai-words" type="number" min={50} max={600} step={10} value={wordCount} onChange={(event) => setWordCount(Number(event.target.value))} className={fieldClass} /></div>
            <div><label htmlFor="fill-blanks-ai-difficulty" className="block text-sm font-medium text-dark">{copy.difficulty}</label><select id="fill-blanks-ai-difficulty" value={aiDifficulty} onChange={(event) => setAiDifficulty(event.target.value as AiDifficulty)} className={fieldClass}><option value="easy">{copy.easy}</option><option value="medium">{copy.medium}</option><option value="hard">{copy.hard}</option></select></div>
          </div>
          <label htmlFor="fill-blanks-ai-grade" className="mt-3 block text-sm font-medium text-dark">{copy.gradeLevel}</label>
          <input id="fill-blanks-ai-grade" value={gradeLevel} onChange={(event) => setGradeLevel(event.target.value)} className={fieldClass} />
          {error && <p role="alert" aria-live="assertive" className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
          <div className="mt-5 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <button type="button" onClick={() => setShowAiModal(false)} disabled={loading} className="min-h-11 rounded-xl border border-border px-5 text-sm font-semibold text-dark">{copy.cancel}</button>
            <button type="button" onClick={() => void generateText()} disabled={loading} className={buttonClass}>{loading ? <><LoaderCircle size={16} className="animate-spin" />{copy.generating}</> : <><Sparkles size={16} />{copy.generateText}</>}</button>
          </div>
        </section>
      </div>}
    </RoleBasedLayout>
  );
}
