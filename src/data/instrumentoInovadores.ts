import type { BlocoOuvir } from "@/data/instrumentosOuvir";

export const versaoInstrumentoInovadores = "1.0";

export const camposIdentificacaoInovadores = [
  { id: "municipio", label: "Município", tipo: "texto" },
  { id: "iniciativa_nome", label: "Nome da iniciativa ou empresa", tipo: "texto" },
  { id: "ano_inicio", label: "Ano de início da iniciativa", tipo: "numero" },
  { id: "entrevistado", label: "Nome do inovador entrevistado", tipo: "texto" },
  { id: "contato_entrevistado", label: "Contato do inovador entrevistado", tipo: "texto" },
  { id: "cargo_funcao", label: "Cargo/função do(a) entrevistado(a)", tipo: "texto" },
  { id: "formacao", label: "Formação do(a) inovador(a) (área e nível)", tipo: "texto" },
  { id: "data_entrevista", label: "Data da entrevista", tipo: "data" },
  { id: "duracao_minutos", label: "Duração da entrevista (minutos)", tipo: "numero" },
] as const;

export const blocosInovadores: BlocoOuvir[] = [
  {
    titulo: "Bloco 1 – História e natureza da inovação",
    orientacao: "Todas as perguntas são abertas. Registre em texto livre os principais pontos da fala do respondente. Use linguagem simples e próxima do dia a dia.",
    perguntas: [
      {
        id: "in_q1_historia",
        numero: "1",
        texto: "Conte um pouco a história da iniciativa inovadora: como e quando surgiu a ideia, e qual problema ou necessidade da região e/ou da sua empresa vocês queriam resolver?",
        apoio: "Deixe a pessoa contar livremente. Anote ou grave o que já responder das próximas perguntas para não as repetir.",
      },
      {
        id: "in_q2_conceito_inovacao",
        numero: "2",
        texto: "Para você, o que é inovação?",
        apoio: "Registre a resposta tal como foi dada (inclusive “não sei”). Se a pessoa não souber ou hesitar, pergunte: “O que vocês fazem hoje de diferente do que faziam antes, ou do que se faz em outros lugares?”, “Existe algo parecido na região?” e “Que problema isso resolve?”. Não apresente o conceito do projeto antes da resposta espontânea.",
      },
      {
        id: "in_q3_novidade",
        numero: "3",
        texto: "O que a sua iniciativa trouxe de novo — um produto, um serviço, um jeito diferente de produzir, de vender ou de se organizar?",
        apoio: "Classifique a resposta como produto, serviço, processo, organizacional, metodológica, institucional ou modelo de negócio; não é preciso ler essas categorias ao entrevistado. Possivelmente parte da resposta já aparece na pergunta 1. Pergunte ou reforce somente se necessário: “O(A) senhor(a) comentou que..., gostaria de acrescentar algo sobre...?”.",
      },
    ],
  },
  {
    titulo: "Bloco 2 – Financiamento e apoio",
    perguntas: [
      {
        id: "in_q4_financiamento",
        numero: "4",
        texto: "Como a iniciativa foi financiada até hoje? (recursos próprios, editais da Fapes, Sebrae, Findes, bancos, investidores, prefeitura, outros)",
        apoio: "Registre todas as fontes que o inovador indicar.",
      },
      {
        id: "in_q5_apoio_negado",
        numero: "5",
        texto: "Já tentou conseguir algum apoio ou financiamento e não conseguiu? Se sim, o que aconteceu?",
        apoio: "Aplicar apenas se pertinente.",
      },
      {
        id: "in_q6_apoio_instituicoes",
        numero: "6",
        texto: "Alguma universidade, instituto (como Ifes ou Incaper), incubadora ou núcleo de inovação já ajudou a iniciativa? Se sim, como?",
      },
    ],
  },
  {
    titulo: "Bloco 3 – Impacto e maturidade",
    perguntas: [
      {
        id: "in_q7_impacto",
        numero: "7",
        texto: "Que diferença a iniciativa faz para a região — para as pessoas, para a economia, para o meio ambiente ou para a cultura? Pode dar um exemplo?",
      },
      {
        id: "in_q8_maturidade",
        numero: "8",
        texto: "Em que fase a iniciativa está hoje: ainda é uma ideia ou um teste, já funciona em pequena escala ou já está consolidada e crescendo?",
      },
    ],
  },
  {
    titulo: "Bloco 4 – Conexões",
    perguntas: [{
      id: "in_q9_conexoes",
      numero: "9",
      texto: "Com quem a iniciativa se relaciona ou faz parcerias na região — prefeitura, outras empresas, universidades, associações, outras iniciativas?",
    }],
  },
  {
    titulo: "Bloco 5 – Vínculo com a vocação territorial",
    perguntas: [{
      id: "in_q10_vocacao",
      numero: "10",
      texto: "Em que área a iniciativa atua (por exemplo: agricultura, turismo, indústria, comércio, tecnologia, cultura)? Ela tem ligação com aquilo que a região já faz bem ou pelo que é conhecida (potencialidade econômica)? Como?",
      apoio: "A região não se limita ao município; pode ser uma região do estado. Dê exemplos da realidade local, sempre mais de um, para não induzir a resposta.",
    }],
  },
  {
    titulo: "Bloco 6 – Lacunas",
    perguntas: [
      { id: "in_q11_lacunas", numero: "11", texto: "O que falta hoje na região para apoiar quem quer inovar?" },
      { id: "in_q12_oportunidades", numero: "12", texto: "Você vê alguma oportunidade de inovação na região que ainda não está sendo aproveitada?" },
    ],
  },
  {
    titulo: "Bloco 7 – Novas indicações (opcional)",
    perguntas: [{
      id: "in_q13_indicacoes",
      numero: "13",
      texto: "Conhece outras pessoas ou iniciativas na região que fazem algo novo ou diferente e que deveríamos conhecer? Pode passar o contato?",
    }],
  },
];

export const fechamentoInstrumentoInovadores = "Fechamento: agradecer e explicar os próximos passos (relatório técnico regional e painel territorial público). Os dados, ao final, serão disponibilizados na página do Instituto Jones dos Santos Neves: https://ijsn.es.gov.br/.";
