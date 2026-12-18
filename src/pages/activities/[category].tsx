import axios from "axios";
import Head from "next/head";
import Link from "next/link";
import type { GetServerSideProps } from "next";
import { ArrowLeft, ArrowRight, Gamepad2 } from "lucide-react";
import { PublicHeader } from "@/components/layout/PublicHeader";
import { PublicFooter } from "@/components/layout/PublicFooter";
import { ActivityCoverImage } from "@/modules/activities/components/ActivityCoverImage";
import type { ActivityType, ListedActivity } from "@/modules/activities/types/activityList.types";

const SITE_URL = "https://timetolearn.com.br";

type SeoActivityType =
  | "listening"
  | "quiz"
  | "word_search"
  | "crossword"
  | "multiple_choice"
  | "sentence_order"
  | "roulette"
  | "hangman"
  | "memory"
  | "word_matching"
  | "sentence_completion"
  | "fill_in_blanks"
  | "mole_hit";

const categoryTypes: Record<string, SeoActivityType> = {
  listening: "listening",
  quiz: "quiz",
  "word-search": "word_search",
  crossword: "crossword",
  "multiple-choice": "multiple_choice",
  "sentence-order": "sentence_order",
  roulette: "roulette",
  hangman: "hangman",
  memory: "memory",
  "word-matching": "word_matching",
  "sentence-completion": "sentence_completion",
  "fill-in-blanks": "fill_in_blanks",
  "mole-hit": "mole_hit",
};

interface CategoryContent {
  title: string;
  description: string;
  intro: string;
  howToUseTitle: string;
  howToUse: string;
  benefitsTitle: string;
  benefits: string[];
  activityLabel: string;
  empty: string;
  browseAll: string;
  play: string;
}

const categoryContent: Record<SeoActivityType, { en: CategoryContent; "pt-BR": CategoryContent }> = {
  listening: {
    en: { title: "Listening Activities Online", description: "Practice listening comprehension with interactive educational activities. Explore listening exercises shared by teachers on TimeToLearn.", intro: "Listening activities help learners understand spoken language, identify key information and build confidence through guided practice.", howToUseTitle: "How to use listening activities", howToUse: "Choose a published activity, read the instructions and listen carefully to the audio. Complete the missing parts or answer the questions, then review your result.", benefitsTitle: "Learning benefits", benefits: ["Develop listening comprehension and attention to detail.", "Practice vocabulary and language patterns in context.", "Use short interactive exercises for individual or classroom practice."], activityLabel: "Public listening activities", empty: "There are no public listening activities available right now.", browseAll: "Explore all activities", play: "Start activity" },
    "pt-BR": { title: "Atividades de Listening Online", description: "Pratique compreensão auditiva com atividades educativas interativas. Explore exercícios de listening compartilhados por professores no TimeToLearn.", intro: "As atividades de listening ajudam os alunos a compreender a língua falada, identificar informações importantes e ganhar confiança com exercícios guiados.", howToUseTitle: "Como utilizar atividades de listening", howToUse: "Escolha uma atividade publicada, leia as instruções e ouça o áudio com atenção. Complete os trechos ou responda às questões e confira seu resultado.", benefitsTitle: "Benefícios para a aprendizagem", benefits: ["Desenvolver compreensão auditiva e atenção aos detalhes.", "Praticar vocabulário e estruturas linguísticas em contexto.", "Utilizar exercícios interativos em estudos individuais ou em sala de aula."], activityLabel: "Atividades públicas de listening", empty: "Não há atividades públicas de listening disponíveis no momento.", browseAll: "Explorar todas as atividades", play: "Iniciar atividade" },
  },
  quiz: {
    en: { title: "Online Educational Quizzes", description: "Practice school subjects and language skills with interactive online quizzes shared by teachers.", intro: "Educational quizzes turn review into an active learning experience. Answer questions, receive feedback and reinforce concepts at your own pace.", howToUseTitle: "How to use online quizzes", howToUse: "Select a published quiz, read each question and choose the answer you consider correct. Complete the activity to review your score and feedback.", benefitsTitle: "Learning benefits", benefits: ["Strengthen recall through active retrieval practice.", "Identify topics that need further review.", "Use quizzes for homework, revision and classroom activities."], activityLabel: "Public quizzes", empty: "There are no public quizzes available right now.", browseAll: "Explore all activities", play: "Start quiz" },
    "pt-BR": { title: "Quiz Educativo Online", description: "Pratique conteúdos escolares e idiomas com quizzes educativos interativos publicados por professores.", intro: "Os quizzes educativos transformam a revisão em uma experiência ativa de aprendizagem. Responda às questões, receba feedback e reforce conceitos no seu ritmo.", howToUseTitle: "Como utilizar quizzes online", howToUse: "Escolha um quiz publicado, leia cada questão e selecione a alternativa que considerar correta. Ao concluir, confira sua pontuação e o feedback.", benefitsTitle: "Benefícios para a aprendizagem", benefits: ["Reforçar a memorização por meio da recuperação ativa.", "Identificar conteúdos que precisam de revisão.", "Utilizar quizzes em tarefas, revisões e atividades em sala de aula."], activityLabel: "Quizzes públicos", empty: "Não há quizzes públicos disponíveis no momento.", browseAll: "Explorar todas as atividades", play: "Iniciar quiz" },
  },
  word_search: {
    en: { title: "Online Word Search Puzzles", description: "Find hidden words in interactive word search puzzles for vocabulary practice and classroom learning.", intro: "Word search puzzles invite learners to recognize vocabulary, scan letter patterns and practice spelling in an engaging format.", howToUseTitle: "How to solve a word search", howToUse: "Open a published puzzle, review the word list and find each word in the letter grid. Select the letters to mark the words you discover.", benefitsTitle: "Learning benefits", benefits: ["Reinforce spelling and vocabulary recognition.", "Practice visual scanning and concentration.", "Adapt vocabulary review to different subjects and age groups."], activityLabel: "Public word search activities", empty: "There are no public word search activities available right now.", browseAll: "Explore all activities", play: "Start puzzle" },
    "pt-BR": { title: "Caça-palavras Online", description: "Encontre palavras escondidas em caça-palavras interativos para praticar vocabulário e apoiar a aprendizagem em sala de aula.", intro: "O caça-palavras estimula o reconhecimento de vocabulário, a identificação de padrões de letras e a prática da ortografia de maneira envolvente.", howToUseTitle: "Como jogar caça-palavras", howToUse: "Abra um desafio publicado, consulte a lista de palavras e localize cada termo na grade de letras. Selecione as letras para marcar as palavras encontradas.", benefitsTitle: "Benefícios para a aprendizagem", benefits: ["Reforçar a ortografia e o reconhecimento de vocabulário.", "Praticar atenção visual e concentração.", "Adaptar a revisão de palavras a diferentes disciplinas e faixas etárias."], activityLabel: "Caça-palavras públicos", empty: "Não há caça-palavras públicos disponíveis no momento.", browseAll: "Explorar todas as atividades", play: "Iniciar desafio" },
  },
  crossword: {
    en: { title: "Online Crossword Activities", description: "Build vocabulary and recall concepts with interactive crossword activities and educational clues.", intro: "Crosswords connect definitions and concepts with words. Learners use clues to retrieve information and check how ideas fit together.", howToUseTitle: "How to complete a crossword", howToUse: "Choose a published crossword, read the horizontal and vertical clues and enter the answers in the matching grid spaces.", benefitsTitle: "Learning benefits", benefits: ["Practice vocabulary, spelling and subject terminology.", "Strengthen recall by connecting clues with concepts.", "Encourage problem-solving and independent learning."], activityLabel: "Public crossword activities", empty: "There are no public crossword activities available right now.", browseAll: "Explore all activities", play: "Start crossword" },
    "pt-BR": { title: "Palavras Cruzadas Online", description: "Amplie o vocabulário e revise conceitos com atividades interativas de palavras cruzadas e pistas educativas.", intro: "As palavras cruzadas relacionam definições e conceitos a seus termos. Os alunos utilizam pistas para recuperar informações e conectar ideias.", howToUseTitle: "Como resolver palavras cruzadas", howToUse: "Escolha uma atividade publicada, leia as pistas horizontais e verticais e digite as respostas nos espaços correspondentes da grade.", benefitsTitle: "Benefícios para a aprendizagem", benefits: ["Praticar vocabulário, ortografia e terminologia das disciplinas.", "Reforçar a memória relacionando pistas e conceitos.", "Estimular a resolução de problemas e o estudo autônomo."], activityLabel: "Palavras cruzadas públicas", empty: "Não há atividades públicas de palavras cruzadas disponíveis no momento.", browseAll: "Explorar todas as atividades", play: "Iniciar atividade" },
  },
  multiple_choice: {
    en: { title: "Multiple Choice Learning Activities", description: "Practice knowledge and make connections with interactive multiple choice educational activities.", intro: "Multiple choice activities help learners compare alternatives, make decisions and receive feedback on their understanding.", howToUseTitle: "How to use multiple choice activities", howToUse: "Select an available activity, examine the prompt and choose the best matching option for each item.", benefitsTitle: "Learning benefits", benefits: ["Practice decision-making and content recall.", "Compare alternatives and identify misconceptions.", "Receive a clear result after completing an activity."], activityLabel: "Public multiple choice activities", empty: "There are no public multiple choice activities available right now.", browseAll: "Explore all activities", play: "Start activity" },
    "pt-BR": { title: "Atividades de Múltipla Escolha", description: "Pratique conhecimentos e estabeleça relações com atividades educativas interativas de múltipla escolha.", intro: "As atividades de múltipla escolha ajudam os alunos a comparar alternativas, tomar decisões e receber feedback sobre sua compreensão.", howToUseTitle: "Como utilizar atividades de múltipla escolha", howToUse: "Selecione uma atividade disponível, analise o enunciado e escolha a alternativa mais adequada para cada item.", benefitsTitle: "Benefícios para a aprendizagem", benefits: ["Praticar tomada de decisão e recuperação de conteúdo.", "Comparar alternativas e identificar conceitos equivocados.", "Receber um resultado claro ao concluir a atividade."], activityLabel: "Atividades públicas de múltipla escolha", empty: "Não há atividades públicas de múltipla escolha disponíveis no momento.", browseAll: "Explorar todas as atividades", play: "Iniciar atividade" },
  },
  sentence_order: {
    en: { title: "Sentence Ordering Activities", description: "Practice grammar, word order and sentence structure with interactive sentence ordering exercises.", intro: "Sentence ordering challenges learners to organize words into meaningful sentences and notice how grammar shapes communication.", howToUseTitle: "How to complete sentence ordering exercises", howToUse: "Open an activity and arrange the available words in the correct order to build each sentence.", benefitsTitle: "Learning benefits", benefits: ["Reinforce grammar and sentence structure.", "Develop awareness of word order and syntax.", "Practice language construction through active participation."], activityLabel: "Public sentence ordering activities", empty: "There are no public sentence ordering activities available right now.", browseAll: "Explore all activities", play: "Start exercise" },
    "pt-BR": { title: "Atividades de Ordenar Frases", description: "Pratique gramática, ordem das palavras e estrutura de frases com exercícios interativos de ordenação.", intro: "Os desafios de ordenar frases levam os alunos a organizar palavras para formar sentenças com sentido e perceber como a gramática estrutura a comunicação.", howToUseTitle: "Como realizar exercícios de ordenar frases", howToUse: "Abra uma atividade e organize as palavras disponíveis na ordem correta para construir cada frase.", benefitsTitle: "Benefícios para a aprendizagem", benefits: ["Reforçar gramática e estrutura das frases.", "Desenvolver percepção da ordem das palavras e da sintaxe.", "Praticar construção de linguagem de forma participativa."], activityLabel: "Atividades públicas de ordenar frases", empty: "Não há atividades públicas de ordenar frases disponíveis no momento.", browseAll: "Explorar todas as atividades", play: "Iniciar exercício" },
  },
  roulette: {
    en: { title: "Educational Question Roulette", description: "Use interactive educational roulette activities to spark discussion, revision and classroom participation.", intro: "A learning roulette introduces an element of surprise to classroom prompts and discussion topics, encouraging learners to participate.", howToUseTitle: "How to use educational roulette", howToUse: "Open a published roulette and spin to reveal a topic or prompt. Use the result to start a discussion or practice session.", benefitsTitle: "Learning benefits", benefits: ["Encourage speaking and classroom participation.", "Introduce variety into revision sessions.", "Support group discussion and spontaneous responses."], activityLabel: "Public roulette activities", empty: "There are no public roulette activities available right now.", browseAll: "Explore all activities", play: "Open roulette" },
    "pt-BR": { title: "Roleta Educativa Online", description: "Utilize roletas educativas interativas para estimular conversas, revisões e participação em sala de aula.", intro: "A roleta de aprendizagem adiciona surpresa a perguntas e temas de discussão, incentivando a participação dos alunos.", howToUseTitle: "Como utilizar uma roleta educativa", howToUse: "Abra uma roleta publicada e gire para revelar um tema ou desafio. Utilize o resultado para iniciar uma conversa ou sessão de prática.", benefitsTitle: "Benefícios para a aprendizagem", benefits: ["Incentivar a expressão oral e a participação em sala.", "Trazer variedade às sessões de revisão.", "Apoiar discussões em grupo e respostas espontâneas."], activityLabel: "Roletas educativas públicas", empty: "Não há roletas educativas públicas disponíveis no momento.", browseAll: "Explorar todas as atividades", play: "Abrir roleta" },
  },
  hangman: {
    en: { title: "Online Hangman Word Game", description: "Learn vocabulary with an interactive hangman word game using clues and images.", intro: "Hangman turns word discovery into a playful challenge. Learners use clues and letter choices to identify a hidden word.", howToUseTitle: "How to play hangman", howToUse: "Choose a published word challenge, read the clue and select letters to discover the hidden word before attempts run out.", benefitsTitle: "Learning benefits", benefits: ["Reinforce spelling and vocabulary recall.", "Use clues to connect meaning with written words.", "Encourage persistence and logical deduction."], activityLabel: "Public hangman activities", empty: "There are no public hangman activities available right now.", browseAll: "Explore all activities", play: "Play hangman" },
    "pt-BR": { title: "Jogo da Forca Online", description: "Aprenda vocabulário com um jogo da forca interativo que utiliza dicas e imagens.", intro: "A forca transforma a descoberta de palavras em um desafio lúdico. Os alunos utilizam dicas e escolhem letras para identificar uma palavra escondida.", howToUseTitle: "Como jogar forca", howToUse: "Escolha um desafio publicado, leia a dica e selecione letras para descobrir a palavra escondida antes que as tentativas terminem.", benefitsTitle: "Benefícios para a aprendizagem", benefits: ["Reforçar ortografia e recuperação de vocabulário.", "Relacionar significado e escrita por meio de dicas.", "Estimular persistência e dedução lógica."], activityLabel: "Atividades públicas de forca", empty: "Não há atividades públicas de forca disponíveis no momento.", browseAll: "Explorar todas as atividades", play: "Jogar forca" },
  },
  memory: {
    en: { title: "Online Memory Matching Games", description: "Improve memory and reinforce learning with interactive matching games using text and images.", intro: "Memory games ask learners to find related pairs. Teachers can use text, images or a combination to review concepts and vocabulary.", howToUseTitle: "How to play memory games", howToUse: "Open a published game, reveal cards and find the matching pairs. Continue until all pairs have been discovered.", benefitsTitle: "Learning benefits", benefits: ["Strengthen recall and visual recognition.", "Connect words, images and concepts.", "Practice focus and working memory in a playful way."], activityLabel: "Public memory games", empty: "There are no public memory games available right now.", browseAll: "Explore all activities", play: "Play memory game" },
    "pt-BR": { title: "Jogo da Memória Online", description: "Desenvolva a memória e reforce a aprendizagem com jogos interativos de associação de textos e imagens.", intro: "Os jogos da memória desafiam os alunos a encontrar pares relacionados. Professores podem utilizar textos, imagens ou a combinação dos dois para revisar conceitos e vocabulário.", howToUseTitle: "Como jogar memória", howToUse: "Abra um jogo publicado, revele as cartas e encontre os pares correspondentes. Continue até descobrir todos os pares.", benefitsTitle: "Benefícios para a aprendizagem", benefits: ["Fortalecer memória e reconhecimento visual.", "Relacionar palavras, imagens e conceitos.", "Praticar foco e memória de trabalho de maneira lúdica."], activityLabel: "Jogos da memória públicos", empty: "Não há jogos da memória públicos disponíveis no momento.", browseAll: "Explorar todas as atividades", play: "Jogar memória" },
  },
  word_matching: {
    en: { title: "Interactive Word Matching Activities", description: "Connect words, definitions and images with interactive word matching exercises for learners.", intro: "Word matching activities help learners recognize relationships between terms, definitions, translations and visual references.", howToUseTitle: "How to use word matching", howToUse: "Choose an activity, then match each item in the word bank with its corresponding target.", benefitsTitle: "Learning benefits", benefits: ["Build vocabulary and concept associations.", "Practice classification and recognition.", "Receive immediate feedback while learning."], activityLabel: "Public word matching activities", empty: "There are no public word matching activities available right now.", browseAll: "Explore all activities", play: "Start matching" },
    "pt-BR": { title: "Atividades de Associação de Palavras", description: "Relacione palavras, definições e imagens com exercícios interativos de associação para estudantes.", intro: "As atividades de associação ajudam os alunos a reconhecer relações entre termos, definições, traduções e referências visuais.", howToUseTitle: "Como utilizar associação de palavras", howToUse: "Escolha uma atividade e associe cada item do banco de palavras ao seu correspondente.", benefitsTitle: "Benefícios para a aprendizagem", benefits: ["Ampliar vocabulário e associações conceituais.", "Praticar classificação e reconhecimento.", "Receber feedback durante a aprendizagem."], activityLabel: "Atividades públicas de associação de palavras", empty: "Não há atividades públicas de associação de palavras disponíveis no momento.", browseAll: "Explorar todas as atividades", play: "Iniciar associação" },
  },
  sentence_completion: {
    en: { title: "Sentence Completion Activities", description: "Practice vocabulary and grammar by completing sentences with missing words in interactive exercises.", intro: "Sentence completion exercises encourage learners to use context and grammar knowledge to choose the words that make each sentence meaningful.", howToUseTitle: "How to complete the sentences", howToUse: "Open an activity, read each sentence and fill the missing spaces with the available words.", benefitsTitle: "Learning benefits", benefits: ["Use context clues to understand meaning.", "Reinforce vocabulary and grammar structures.", "Practice accurate language use in complete sentences."], activityLabel: "Public sentence completion activities", empty: "There are no public sentence completion activities available right now.", browseAll: "Explore all activities", play: "Start exercise" },
    "pt-BR": { title: "Atividades de Completar Frases", description: "Pratique vocabulário e gramática completando frases com palavras que faltam em exercícios interativos.", intro: "Os exercícios de completar frases incentivam os alunos a utilizar o contexto e seus conhecimentos gramaticais para escolher palavras que deem sentido a cada sentença.", howToUseTitle: "Como completar as frases", howToUse: "Abra uma atividade, leia cada frase e preencha os espaços vazios com as palavras disponíveis.", benefitsTitle: "Benefícios para a aprendizagem", benefits: ["Utilizar pistas de contexto para compreender significados.", "Reforçar vocabulário e estruturas gramaticais.", "Praticar o uso correto da língua em frases completas."], activityLabel: "Atividades públicas de completar frases", empty: "Não há atividades públicas de completar frases disponíveis no momento.", browseAll: "Explorar todas as atividades", play: "Iniciar exercício" },
  },
  fill_in_blanks: {
    en: { title: "Fill in the Blanks Activities Online", description: "Practice vocabulary, reading comprehension and grammar with interactive fill-in-the-blanks activities shared by teachers.", intro: "Fill-in-the-blanks activities help learners use context, vocabulary and language rules to complete missing parts of a text. Each challenge encourages careful reading and active recall.", howToUseTitle: "How to use fill-in-the-blanks activities", howToUse: "Choose a published activity, read the text and complete each blank with the correct word or expression. Review your answers when you finish.", benefitsTitle: "Learning benefits", benefits: ["Strengthen reading comprehension and contextual reasoning.", "Reinforce vocabulary, spelling and grammar.", "Practice active recall through short interactive exercises."], activityLabel: "Public fill-in-the-blanks activities", empty: "There are no public fill-in-the-blanks activities available right now.", browseAll: "Explore all activities", play: "Start activity" },
    "pt-BR": { title: "Atividades de Complete as Lacunas Online", description: "Pratique vocabulário, interpretação de texto e gramática com atividades interativas de completar lacunas compartilhadas por professores.", intro: "As atividades de completar lacunas ajudam os alunos a utilizar o contexto, o vocabulário e as regras da língua para preencher partes ausentes de um texto. Cada desafio estimula a leitura atenta e a recuperação ativa de conhecimentos.", howToUseTitle: "Como utilizar atividades de completar lacunas", howToUse: "Escolha uma atividade publicada, leia o texto e complete cada lacuna com a palavra ou expressão correta. Ao terminar, confira suas respostas.", benefitsTitle: "Benefícios para a aprendizagem", benefits: ["Desenvolver interpretação de texto e raciocínio contextual.", "Reforçar vocabulário, ortografia e gramática.", "Praticar a recuperação ativa de conhecimentos com exercícios interativos."], activityLabel: "Atividades públicas de completar lacunas", empty: "Não há atividades públicas de completar lacunas disponíveis no momento.", browseAll: "Explorar todas as atividades", play: "Iniciar atividade" },
  },
  mole_hit: {
    en: { title: "Educational Whack-a-Mole Games", description: "Practice quick recognition and subject knowledge with interactive educational whack-a-mole games.", intro: "Educational whack-a-mole activities add movement and quick decisions to review. Learners identify the correct targets as they appear.", howToUseTitle: "How to play educational whack-a-mole", howToUse: "Start a published game, read the target or instruction and select the correct items as they appear on screen.", benefitsTitle: "Learning benefits", benefits: ["Practice attention and quick recognition.", "Reinforce concepts through repeated retrieval.", "Add an energetic game format to revision."], activityLabel: "Public whack-a-mole activities", empty: "There are no public whack-a-mole activities available right now.", browseAll: "Explore all activities", play: "Play game" },
    "pt-BR": { title: "Jogo Educativo Acerte a Toupeira", description: "Pratique reconhecimento rápido e conhecimentos escolares com jogos educativos interativos de acertar a toupeira.", intro: "As atividades de acertar a toupeira adicionam movimento e decisões rápidas à revisão. Os alunos identificam os alvos corretos conforme aparecem.", howToUseTitle: "Como jogar acerte a toupeira", howToUse: "Inicie um jogo publicado, leia o alvo ou a instrução e selecione os itens corretos conforme aparecem na tela.", benefitsTitle: "Benefícios para a aprendizagem", benefits: ["Praticar atenção e reconhecimento rápido.", "Reforçar conceitos por meio da recuperação repetida.", "Adicionar um formato dinâmico às atividades de revisão."], activityLabel: "Atividades públicas de acertar a toupeira", empty: "Não há jogos públicos de acertar a toupeira disponíveis no momento.", browseAll: "Explorar todas as atividades", play: "Jogar" },
  },
};

interface PublicActivityListResponse {
  success: true;
  data: {
    items: ListedActivity[];
    pagination: { page: number; limit: number; total: number; totalPages: number };
  };
}

interface CategoryPageProps {
  category: SeoActivityType;
  activities: ListedActivity[];
  locale: "en" | "pt-BR";
}

export const getServerSideProps: GetServerSideProps<CategoryPageProps> = async ({ params, locale }) => {
  const categorySlug = typeof params?.category === "string" ? params.category : "";
  const category = categoryTypes[categorySlug];
  if (!category) return { notFound: true };

  let activities: ListedActivity[] = [];
  const apiUrl = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "");
  if (apiUrl) {
    try {
      const response = await axios.get<PublicActivityListResponse>(`${apiUrl}/activities/public`, {
        params: { page: 1, limit: 24, type: category },
        timeout: 10_000,
        headers: { Accept: "application/json" },
      });
      activities = response.data.data.items.filter((item) => item.visibility === "PUBLIC" && item.status === "PUBLISHED");
    } catch {
      activities = [];
    }
  }

  return {
    props: {
      category,
      activities,
      locale: locale === "pt-BR" ? "pt-BR" : "en",
    },
  };
};

function getPlayHref(activity: ListedActivity): string {
  const routeByType: Partial<Record<ActivityType, string>> = {
    listening: "listening",
    fill_in_blanks: "fill-in-blanks",
    quiz: "quiz",
    word_search: "word-search",
    crossword: "crossword",
    multiple_choice: "multiple-choice",
    sentence_order: "sentence-order",
    roulette: "roulette",
    hangman: "hangman",
    memory: "memory",
    word_matching: "word-matching",
    sentence_completion: "sentence-completion",
    mole_hit: "mole-hit",
  };
  const route = routeByType[activity.type];
  return route ? `/activities/${route}/${encodeURIComponent(activity.slug)}/play` : "/activities";
}

export default function ActivityCategoryPage({ category, activities, locale }: CategoryPageProps) {
  const content = categoryContent[category][locale];
  const categorySlug = Object.entries(categoryTypes).find(([, type]) => type === category)?.[0] ?? category;
  const canonical = `${SITE_URL}${locale === "pt-BR" ? "/pt-BR" : ""}/activities/${categorySlug}`;

  return (
    <main className="min-h-screen bg-background">
      <Head>
        <title>{content.title} | TimeToLearn</title>
        <meta name="description" content={content.description} />
        <meta property="og:type" content="website" />
        <meta property="og:title" content={content.title + " | TimeToLearn"} />
        <meta property="og:description" content={content.description} />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "CollectionPage",
              name: content.title,
              description: content.description,
              url: canonical,
              inLanguage: locale,
              breadcrumb: {
                "@type": "BreadcrumbList",
                itemListElement: [
                  { "@type": "ListItem", position: 1, name: locale === "pt-BR" ? "Início" : "Home", item: SITE_URL },
                  { "@type": "ListItem", position: 2, name: locale === "pt-BR" ? "Atividades" : "Activities", item: `${SITE_URL}${locale === "pt-BR" ? "/pt-BR" : ""}/activities` },
                  { "@type": "ListItem", position: 3, name: content.title, item: canonical },
                ],
              },
            }),
          }}
        />
      </Head>
      <PublicHeader />
      <section className="mx-auto w-full max-w-7xl px-5 py-12 sm:px-8 lg:px-10">
        <Link href="/activities" className="inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-primary hover:underline">
          <ArrowLeft size={16} aria-hidden="true" /> {content.browseAll}
        </Link>

        <header className="mx-auto mt-6 max-w-4xl text-center">
          <p className="text-xs font-bold uppercase tracking-[.18em] text-accent">TimeToLearn · {locale === "pt-BR" ? "Aprendizagem interativa" : "Interactive learning"}</p>
          <h1 className="mt-3 text-3xl font-extrabold leading-tight text-dark sm:text-4xl">{content.title}</h1>
          <p className="mt-4 text-base leading-7 text-muted">{content.intro}</p>
        </header>

        <section className="mt-12" aria-labelledby="public-category-activities">
          <h2 id="public-category-activities" className="text-2xl font-bold text-dark">{content.activityLabel}</h2>
          {activities.length > 0 ? (
            <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {activities.map((activity) => {
                const name = activity.publishedVersion?.name ?? activity.latestVersion?.name ?? (locale === "pt-BR" ? "Atividade" : "Activity");
                const description = activity.latestVersion?.description;
                return (
                  <article key={activity.slug} className="flex flex-col rounded-2xl border border-border bg-white p-5 shadow-sm">
                    <ActivityCoverImage type={activity.type} coverImageUrl={activity.coverImageUrl} altText={activity.coverAltText ?? name} loading="lazy" />
                    <h3 className="mt-4 text-lg font-bold text-dark">{name}</h3>
                    {description && <p className="mt-2 line-clamp-3 text-sm leading-6 text-muted">{description}</p>}
                    <Link href={getPlayHref(activity)} className="mt-5 inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-dark px-4 text-sm font-semibold text-white hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring">
                      <Gamepad2 size={16} aria-hidden="true" /> {content.play} <ArrowRight size={16} aria-hidden="true" />
                    </Link>
                  </article>
                );
              })}
            </div>
          ) : (
            <p className="mt-5 rounded-xl border border-border bg-white p-5 text-sm text-muted">{content.empty}</p>
          )}
        </section>

        <section className="mt-14 grid gap-8 rounded-2xl border border-border bg-white p-6 sm:p-8 md:grid-cols-2">
          <div>
            <h2 className="text-xl font-bold text-dark">{content.howToUseTitle}</h2>
            <p className="mt-3 text-sm leading-7 text-muted">{content.howToUse}</p>
          </div>
          <div>
            <h2 className="text-xl font-bold text-dark">{content.benefitsTitle}</h2>
            <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-6 text-muted">
              {content.benefits.map((benefit) => <li key={benefit}>{benefit}</li>)}
            </ul>
          </div>
        </section>
        <div className="mt-10 text-center">
          <Link href="/activities" className="inline-flex min-h-11 items-center justify-center rounded-xl bg-primary px-6 text-sm font-semibold text-white hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring">
            {content.browseAll}
          </Link>
        </div>
      </section>
      <PublicFooter />
    </main>
  );
}
