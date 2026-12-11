import type { BlocoOuvir } from "@/data/instrumentosOuvir";

export const versaoInstrumentoInstituicoes = "1.0";

export const tiposInstituicaoEnsinoPesquisa = [
  "Ifes",
  "Ufes",
  "CEET",
  "Incaper",
  "Senar",
  "hub/incubadora",
  "NIT",
  "Outra",
] as const;

export type CampoIdentificacaoInstituicoes = {
  id: string;
  label: string;
  tipo: "texto" | "selecao" | "municipio" | "numero" | "data";
  obrigatorio?: boolean;
};

export const camposIdentificacaoInstituicoes: CampoIdentificacaoInstituicoes[] = [
  { id: "instituicao_nome", label: "Instituição (nome)", tipo: "texto" },
  { id: "instituicao_tipo", label: "Tipo de instituição", tipo: "selecao" },
  { id: "municipio", label: "Município", tipo: "municipio" },
  { id: "municipios_abrangencia", label: "Abrangência territorial da instituição", tipo: "texto" },
  {
    id: "cursos_cti_aproximado",
    label: "Número aproximado de cursos, programas ou linhas de pesquisa ligados a CT&I (pode ser complementado posteriormente)",
    tipo: "numero",
    obrigatorio: false,
  },
  { id: "entrevistado", label: "Nome do(a) respondente", tipo: "texto" },
  { id: "cargo_funcao", label: "Cargo/função do(a) respondente", tipo: "texto" },
  { id: "formacao", label: "Formação (área e nível) do(a) entrevistado(a)", tipo: "texto" },
  { id: "tempo_cargo", label: "Tempo no cargo/função do(a) entrevistado(a)", tipo: "texto" },
  { id: "data_entrevista", label: "Data da entrevista", tipo: "data" },
  { id: "duracao_minutos", label: "Duração (minutos)", tipo: "numero" },
];

export const blocosInstituicoesPesquisa: BlocoOuvir[] = [
  {
    titulo: "Bloco 1 – Percepção sobre inovação",
    perguntas: [{
      id: "ip_q1_percepcao_inovacao",
      numero: "1",
      texto: "Para o(a) senhor(a), o que é inovação? Pode dar um exemplo de algo inovador no setor ou na região?",
      apoio: "Registre a resposta tal como foi dada (inclusive “não sei”). Se a pessoa não souber ou hesitar, pergunte: “O que vocês fazem hoje de diferente do que faziam antes, ou do que se faz em outros lugares?”, “Existe algo parecido na região?” e “Que problema isso resolve?”. Não apresente o conceito do projeto antes da resposta espontânea.",
    }],
  },
  {
    titulo: "Bloco 2 – Estrutura de pesquisa, extensão e inovação",
    perguntas: [
      {
        id: "ip_q2_estruturas_inovacao",
        numero: "2",
        texto: "A instituição possui laboratórios, incubadora (espaço que apoia a criação de novas empresas), NIT (Núcleo de Inovação Tecnológica, setor que cuida de patentes e parcerias com empresas) ou outra estrutura formal de apoio à inovação? Se sim, poderia nos descrever?",
      },
      {
        id: "ip_q3_grupos_parcerias",
        numero: "3",
        texto: "Existem grupos de pesquisa, projetos de extensão ou parcerias com empresas voltados à inovação no território?",
      },
    ],
  },
  {
    titulo: "Bloco 3 – Experiências de inovação",
    perguntas: [
      {
        id: "ip_q4_experiencias_inovacao",
        numero: "4",
        texto: "Pode citar projetos, produtos, processos ou iniciativas desenvolvidas pela instituição (ou em parceria) que considere inovadoras, sobretudo a partir de 2023? O que foi feito em cada um?",
        apoio: "Possivelmente vai exigir consulta.",
      },
      {
        id: "ip_q5_patentes_transferencia",
        numero: "5",
        texto: "Houve geração de patentes, spin-offs (empresas criadas a partir de pesquisas ou de pessoas da instituição), startups (empresas novas de base tecnológica) ou transferência de tecnologia para o território a partir dessas experiências?",
      },
    ],
  },
  {
    titulo: "Bloco 4 – Articulação",
    perguntas: [{
      id: "ip_q6_articulacao",
      numero: "6",
      texto: "Como a instituição se articula com o setor produtivo e com o poder público local em torno da inovação?",
    }],
  },
  {
    titulo: "Bloco 5 – Vocações e lacunas",
    perguntas: [
      {
        id: "ip_q7_vocacoes_territoriais",
        numero: "7",
        texto: "Quais potencialidades econômicas do território (aquilo que a região já faz bem ou pelo que é conhecida – por exemplo, agricultura, turismo, indústria, comércio, serviços) a instituição já apoia ou poderia apoiar tecnicamente?",
      },
      {
        id: "ip_q8_lacunas_inovacao",
        numero: "8",
        texto: "Quais as principais lacunas – de formação, infraestrutura, financiamento ou articulação – para fortalecer a inovação no território?",
      },
      {
        id: "ip_q9_potencial_inexplorado",
        numero: "9",
        texto: "Há algum potencial para inovação inexplorado no município? Se sim, poderia nos falar um pouco sobre?",
      },
    ],
  },
  {
    titulo: "Bloco 6 – Indicações (obrigatória)",
    perguntas: [{
      id: "ip_q10_indicacoes",
      numero: "10",
      texto: "Pode indicar pesquisadores, egressos, empresas juniores ou empreendedores ligados à instituição que sejam referência em inovação, para a próxima etapa da pesquisa?",
      apoio: "Registrar nome, contato e o motivo da indicação para cada inovador citado. Se a pessoa precisar consultar colegas ou registros, combine o envio posterior (WhatsApp ou e-mail).",
    }],
  },
];

export const fechamentoInstrumentoInstituicoes = "Fechamento: agradecer e explicar os próximos passos (relatório técnico regional e painel territorial público). Os dados, ao final, serão disponibilizados na página do Instituto Jones dos Santos Neves: https://ijsn.es.gov.br/.";
