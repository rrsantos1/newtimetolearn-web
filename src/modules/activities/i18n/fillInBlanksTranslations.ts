export interface FillInBlanksCopy {
  newTitle: string; editTitle: string; description: string; backToActivities: string;
  title: string; difficulty: string; easy: string; medium: string; hard: string;
  descriptionLabel: string; instructions: string; activityText: string; activityTextHint: string;
  createWithAi: string; text: string; selectionToBlank: string; blankSettings: string;
  noBlanks: string; blank: string; correctAnswers: string; extraOptions: string;
  optionsPlaceholder: string; saving: string; saveChanges: string; createActivity: string;
  aiTitle: string; aiDescription: string; topic: string; objective: string; wordCount: string;
  gradeLevel: string; closeAi: string; cancel: string; generating: string; generateText: string;
  removeBlank: string; selectTextFirst: string; overlappingBlank: string; topicRequired: string;
  objectiveRequired: string; wordCountInvalid: string; aiNoBlanks: string; aiInvalidBlanks: string; titleRequired: string;
  textRequired: string; createOneBlank: string; answerRequired: string; updated: string;
  textChanged: string; operationFailed: string; defaultInstructions: string;
  characterCount: (length: number, blanks: number) => string;
  generatedNotice: (count: number) => string;
  previewBlanks: string; confirmGeneratedText: string; regenerateOrCancel: string;
}
const messages: Record<"en" | "pt-BR", FillInBlanksCopy> = {
  en: {
    newTitle: "New Fill in the Blanks activity", editTitle: "Edit Fill in the Blanks",
    description: "Create texts with blanks for your students to complete.", backToActivities: "Back to activities",
    title: "Title *", difficulty: "Difficulty", easy: "Easy", medium: "Medium", hard: "Hard",
    descriptionLabel: "Description", instructions: "Student instructions", activityText: "Activity text",
    activityTextHint: "Paste a text or generate content with blanks using AI.", createWithAi: "Create with AI",
    text: "Text *", selectionToBlank: "Turn selection into a blank", blankSettings: "Blank settings",
    noBlanks: "No blanks created. Select a passage in the text or generate blanks with AI.",
    blank: "Blank", correctAnswers: "Correct answers (comma-separated) *",
    extraOptions: "Additional dropdown options (optional; correct answers are included automatically. If empty, students will type their answers)",
    optionsPlaceholder: "Option 1, Option 2, Option 3", saving: "Saving...", saveChanges: "Save changes",
    createActivity: "Create activity", aiTitle: "Create text with AI",
    aiDescription: "Enter the topic and learning objective to generate the text and blanks automatically.",
    topic: "Topic *", objective: "Learning objective *", wordCount: "Approximate word count",
    gradeLevel: "Grade level", closeAi: "Close AI generator", cancel: "Cancel", generating: "Generating...",
    generateText: "Generate text and blanks", removeBlank: "Remove blank", selectTextFirst: "First select a word or phrase in the text.",
    overlappingBlank: "The selected passage overlaps another blank.", topicRequired: "Enter the activity topic.",
    objectiveRequired: "Enter the learning objective.", wordCountInvalid: "Word count must be between 50 and 600.",
    aiNoBlanks: "AI generated text without valid blanks. Try another topic or objective.",
    aiInvalidBlanks: "AI returned overlapping or invalid blank suggestions. Generate the text again.",
    titleRequired: "Enter the activity title.", textRequired: "Enter the activity text.",
    createOneBlank: "Create at least one blank in the text.", answerRequired: "Each blank needs at least one correct answer.",
    updated: "Activity updated successfully.", textChanged: "The text changed. Previous blanks were removed; select the desired passages again.",
    operationFailed: "Unable to complete the operation.", defaultInstructions: "Complete the blanks in the text.",
    characterCount: (length, blanks) => `${length}/4096 characters · ${blanks} blanks`,
    generatedNotice: (count) => `Text generated with ${count} blanks. Review the answers before saving.`,
    previewBlanks: "Suggested blanks", confirmGeneratedText: "Use this text", regenerateOrCancel: "Discard and generate again",
  },
  "pt-BR": {
    newTitle: "Nova atividade Fill in the Blanks", editTitle: "Editar Fill in the Blanks",
    description: "Crie textos com lacunas para seus alunos completarem.", backToActivities: "Voltar às atividades",
    title: "Título *", difficulty: "Dificuldade", easy: "Fácil", medium: "Média", hard: "Difícil",
    descriptionLabel: "Descrição", instructions: "Instruções para o aluno", activityText: "Texto da atividade",
    activityTextHint: "Cole um texto ou gere um conteúdo com lacunas usando IA.", createWithAi: "Criar com IA",
    text: "Texto *", selectionToBlank: "Transformar seleção em lacuna", blankSettings: "Configuração das lacunas",
    noBlanks: "Nenhuma lacuna criada. Selecione um trecho do texto ou gere as lacunas com IA.",
    blank: "Lacuna", correctAnswers: "Respostas corretas (separe por vírgula) *",
    extraOptions: "Opções adicionais do combo box (opcional; as respostas corretas também aparecem automaticamente. Se vazio, o aluno digitará a resposta)",
    optionsPlaceholder: "Alternativa 1, Alternativa 2, Alternativa 3", saving: "Salvando...", saveChanges: "Salvar alterações",
    createActivity: "Criar atividade", aiTitle: "Criar texto com IA",
    aiDescription: "Informe o tema e o objetivo pedagógico para gerar o texto e as lacunas automaticamente.",
    topic: "Tema *", objective: "Objetivo pedagógico *", wordCount: "Quantidade aproximada de palavras",
    gradeLevel: "Faixa escolar", closeAi: "Fechar gerador de IA", cancel: "Cancelar", generating: "Gerando...",
    generateText: "Gerar texto e lacunas", removeBlank: "Remover lacuna", selectTextFirst: "Selecione primeiro uma palavra ou expressão no texto.",
    overlappingBlank: "O trecho selecionado se sobrepõe a outra lacuna.", topicRequired: "Informe o tema da atividade.",
    objectiveRequired: "Informe o objetivo pedagógico.", wordCountInvalid: "A quantidade de palavras deve ficar entre 50 e 600.",
    aiNoBlanks: "A IA gerou um texto sem lacunas válidas. Tente novamente com outro tema ou objetivo.",
    aiInvalidBlanks: "A IA retornou lacunas repetidas, sobrepostas ou inválidas. Gere o texto novamente.",
    titleRequired: "Informe o título da atividade.", textRequired: "Informe o texto da atividade.",
    createOneBlank: "Crie pelo menos uma lacuna no texto.", answerRequired: "Cada lacuna precisa ter pelo menos uma resposta correta.",
    updated: "Atividade atualizada com sucesso.", textChanged: "O texto foi alterado. As lacunas anteriores foram removidas; selecione novamente os trechos desejados.",
    operationFailed: "Não foi possível concluir a operação.", defaultInstructions: "Complete as lacunas do texto.",
    characterCount: (length, blanks) => `${length}/4096 caracteres · ${blanks} lacunas`,
    generatedNotice: (count) => `Texto gerado com ${count} lacunas. Revise as respostas antes de salvar.`,
    previewBlanks: "Lacunas sugeridas", confirmGeneratedText: "Usar este texto", regenerateOrCancel: "Descartar e gerar novamente",
  },
};
export function getFillInBlanksCopy(locale: string): FillInBlanksCopy {
  return messages[locale === "pt-BR" ? "pt-BR" : "en"];
}
