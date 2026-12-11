export const tiposAmbiente = [
  { value: "incubadora", label: "Incubadora" },
  { value: "aceleradora", label: "Aceleradora" },
  { value: "parque_tecnologico", label: "Parque Tecnológico" },
  { value: "hub_inovacao", label: "Hub de Inovação" },
  { value: "nit", label: "NIT (Núcleo de Inovação Tecnológica)" },
  { value: "outro", label: "Outro:" },
] as const;

export type TipoAmbiente = (typeof tiposAmbiente)[number]["value"];
export type ValorResposta = string | string[] | boolean | null;
export interface RespostasMapeamento {
  [campo: string]: ValorResposta | RespostasMapeamento;
}

export interface OpcaoPergunta {
  valor: string;
  rotulo: string;
  complemento?: string | undefined;
}

export interface PerguntaMapeamento {
  id: string;
  enunciado: string;
  tipo: "texto" | "numero" | "escolha" | "simNaoDetalhe" | "simNaoEscolha";
  opcoes?: OpcaoPergunta[];
  selecao?: "unica" | "multipla";
  complementoSim?: string;
  opcional?: boolean;
}

const escolha = (
  id: string,
  enunciado: string,
  rotulos: string[],
  complemento?: (indice: number) => string | undefined,
): PerguntaMapeamento => ({
  id,
  enunciado,
  tipo: "escolha",
  selecao: "unica",
  opcoes: rotulos.map((rotulo, indice) => ({
    valor: `${id}_${indice}`,
    rotulo,
    complemento: complemento?.(indice),
  })),
});

const texto = (
  id: string,
  enunciado: string,
  tipo: "texto" | "numero" = "texto",
  opcional = false,
): PerguntaMapeamento => ({ id, enunciado, tipo, opcional });

export const versaoCatalogoMapeamento = 1;

export const perguntasPorTipo: Record<TipoAmbiente, PerguntaMapeamento[]> = {
  incubadora: [
    escolha(
      "naturezaJuridica",
      "Qual a natureza jurídica da incubadora?",
      [
        "Associação civil sem fins lucrativos",
        "Fundação",
        "Órgão público (vinculado a secretaria, universidade, etc.)",
        "Empresa privada",
        "Outra:",
      ],
      (i) => (i === 4 ? "Outra:" : undefined),
    ),
    {
      id: "vinculoInstitucional",
      enunciado:
        "A incubadora é vinculada a alguma instituição de ensino, ICT ou órgão governamental?",
      tipo: "simNaoDetalhe",
      complementoSim: "Se sim, qual?",
    },
    escolha("modeloIncubacao", "Qual o modelo de incubação adotado?", [
      "Incubação tradicional (residência)",
      "Pré-incubação",
      "Incubação à distância (não residencial)",
      "Modelo misto",
      "Não sei informar",
    ]),
    texto(
      "empresasIncubadas",
      "Se possível, cite empresas que já foram ou estão atualmente incubadas",
      "texto",
      true,
    ),
    texto(
      "setoresIncubadas",
      "Quais são os principais setores ou áreas de atuação das empresas incubadas? (Ex.: TIC, biotecnologia, agronegócio, economia criativa, etc.)",
    ),
    escolha(
      "processoSelecao",
      "A incubadora realiza processo de seleção para ingresso de novas empresas? Se sim, com que periodicidade?",
      [
        "Sim, periodicamente (qual a frequência?):",
        "Sim, por fluxo contínuo",
        "Não",
        "Não sei informar",
      ],
      (i) => (i === 0 ? "Qual a frequência?" : undefined),
    ),
    escolha(
      "avaliacaoResultados",
      "Existe avaliação formal de resultados das empresas incubadas?",
      [
        "Sim, com indicadores de desempenho (faturamento, geração de empregos, etc.)",
        "Sim, apenas relatórios descritivos",
        "Não",
        "Não sei informar",
      ],
    ),
  ],
  aceleradora: [
    escolha(
      "modeloAceleracao",
      "Qual o modelo de aceleração praticado?",
      [
        "Aceleração em grupo (turmas/coortes)",
        "Aceleração individual (one-on-one)",
        "Programa de pré-aceleração",
        "Corporate venture / aceleração corporativa",
        "Outro:",
      ],
      (i) => (i === 4 ? "Outro:" : undefined),
    ),
    texto("duracaoAceleracao", "Qual a duração média de um ciclo/programa de aceleração?"),
    escolha(
      "investimentoStartups",
      "A aceleradora realiza investimento financeiro nas startups aceleradas?",
      [
        "Sim, via equity (participação societária)",
        "Sim, via mútuo conversível ou outro instrumento",
        "Sim, por meio de subvenção ou prêmio (não reembolsável)",
        "Não realiza investimento direto",
        "Não sei informar",
      ],
    ),
    texto(
      "startupsAceleradas",
      "Cite startups já passaram pelo programa de aceleração desde a fundação",
    ),
    escolha("estagioStartups", "Qual o estágio predominante das startups atendidas?", [
      "Ideação (apenas uma ideia)",
      "MVP (Produto Mínimo Viável) em desenvolvimento",
      "Operação com tração inicial (primeiros clientes)",
      "Escala (crescimento acelerado)",
      "Não sei informar",
    ]),
    escolha(
      "relacionamentoInvestidores",
      "A aceleradora possui programa de relacionamento com investidores (demo day, pitch sessions, etc.)?",
      ["Sim, regularmente", "Sim, eventualmente", "Não", "Não sei informar"],
    ),
  ],
  parque_tecnologico: [
    escolha(
      "modeloGestaoParque",
      "Qual o modelo de gestão do parque?",
      [
        "Gestão pública direta",
        "Gestão por fundação ou associação (privada sem fins lucrativos)",
        "Gestão por empresa privada (concessão/PPP)",
        "Modelo misto",
        "Outro:",
      ],
      (i) => (i === 4 ? "Outro:" : undefined),
    ),
    texto(
      "quantidadeInstalados",
      "Quantas empresas/instituições estão instaladas atualmente?",
      "numero",
    ),
    {
      ...escolha(
        "tiposInstituicoes",
        "Quais tipos de instituições estão presentes no parque? (marque todas as aplicáveis)",
        [
          "Empresas de base tecnológica",
          "Centros de P&D de empresas",
          "ICTs / Universidades",
          "Startups",
          "Órgãos governamentais de fomento",
          "Serviços de apoio (advocacia, contabilidade, etc.)",
          "Outros:",
        ],
        (i) => (i === 6 ? "Outros:" : undefined),
      ),
      selecao: "multipla",
    },
    {
      id: "infraestruturaCompartilhada",
      enunciado: "O parque oferece infraestrutura compartilhada? Se sim, quais?",
      tipo: "simNaoEscolha",
      opcoes: [
        "Laboratórios especializados",
        "Auditórios e salas de reunião",
        "Data centers / infraestrutura de TI",
        "Restaurantes e áreas de convivência",
        "Outros:",
      ].map((rotulo, indice) => ({
        valor: `infraestruturaCompartilhada_${indice}`,
        rotulo,
        complemento: indice === 4 ? "Outros:" : undefined,
      })),
      selecao: "unica",
    },
    escolha(
      "incentivosFiscais",
      "Existem incentivos fiscais ou benefícios para as empresas se instalarem no parque?",
      ["Sim (quais?):", "Não", "Não sei informar"],
      (i) => (i === 0 ? "Quais?" : undefined),
    ),
    escolha(
      "governancaParque",
      "O parque possui governança formalizada (conselho gestor, comitê técnico, etc.)?",
      ["Sim", "Não", "Em processo de implementação", "Não sei informar"],
    ),
  ],
  hub_inovacao: [
    escolha(
      "naturezaHub",
      "Qual a natureza do hub?",
      [
        "Hub público (governamental)",
        "Hub privado (empresarial)",
        "Hub misto (parceria público-privada)",
        "Hub comunitário / independente",
        "Hub corporativo (vinculado a uma grande empresa)",
        "Outro:",
      ],
      (i) => (i === 5 ? "Outro:" : undefined),
    ),
    escolha(
      "modeloOperacaoHub",
      "Qual o modelo de operação do hub?",
      [
        "Coworking / espaço compartilhado",
        "Programa de inovação aberta",
        "Comunidade e networking",
        "Laboratório de experimentação (living lab)",
        "Modelo híbrido (combinação dos anteriores)",
        "Outro:",
      ],
      (i) => (i === 5 ? "Outro:" : undefined),
    ),
    texto(
      "quantidadeMembrosHub",
      "Quantos membros/empresas residentes o hub possui atualmente?",
      "numero",
    ),
    {
      ...escolha(
        "atividadesHub",
        "Quais tipos de atividades o hub promove com mais frequência? (marque todas as aplicáveis)",
        [
          "Eventos de networking e meetups",
          "Workshops e capacitações",
          "Desafios e programas de inovação aberta",
          "Rodadas de negócios e conexão com investidores",
          "Projetos de impacto social ou urbano",
          "Outras:",
        ],
        (i) => (i === 5 ? "Outras:" : undefined),
      ),
      selecao: "multipla",
    },
    escolha(
      "atuacaoEmRedeHub",
      "O hub atua em rede com outros ambientes de inovação do ES ou fora do estado?",
      ["Sim, com frequência", "Sim, ocasionalmente", "Não", "Não sei informar"],
    ),
    escolha(
      "perfilPublicoHub",
      "Qual o perfil predominante do público atendido pelo hub?",
      [
        "Empreendedores iniciantes",
        "Startups em estágio inicial",
        "Empresas consolidadas (inovação aberta)",
        "Estudantes e pesquisadores",
        "Setor público (inovação em governo)",
        "Outro:",
      ],
      (i) => (i === 5 ? "Outro:" : undefined),
    ),
  ],
  nit: [
    escolha(
      "constituicaoNit",
      "O NIT está formalmente constituído conforme a Lei de Inovação (Lei nº 10.973/2004)?",
      ["Sim", "Não", "Em processo de constituição", "Não sei informar"],
    ),
    escolha(
      "instituicaoNit",
      "A qual instituição o NIT está vinculado?",
      [
        "Universidade",
        "Instituto Federal",
        "ICT pública (centro de pesquisa)",
        "ICT privada",
        "Outro:",
      ],
      (i) => (i === 4 ? "Outro:" : undefined),
    ),
    {
      ...escolha(
        "competenciasNit",
        "Quais são as competências formalmente atribuídas ao NIT? (marque todas as aplicáveis)",
        [
          "Gestão da propriedade intelectual (patentes, marcas, softwares)",
          "Transferência de tecnologia e licenciamento",
          "Estímulo à criação de empresas spin-off",
          "Articulação com o setor produtivo",
          "Apoio à formulação de políticas de inovação na instituição",
          "Outras:",
        ],
        (i) => (i === 5 ? "Outras:" : undefined),
      ),
      selecao: "multipla",
    },
    escolha(
      "participacaoRedesNit",
      "O NIT participa de redes ou programas de apoio a NITs",
      ["Sim (qual?):", "Não", "Não sei informar"],
      (i) => (i === 0 ? "Qual?" : undefined),
    ),
  ],
  outro: [
    texto("tipoOutro", "Especifique o tipo de ambiente:", "texto", true),
    texto(
      "objetivoFuncionamentoOutro",
      "Descreva o objetivo e o funcionamento do ambiente:",
      "texto",
      true,
    ),
    texto("responsavelOutro", "Quem é o órgão ou entidade responsável?", "texto", true),
    texto(
      "produtosServicosOutro",
      "Quais são os principais produtos ou serviços oferecidos?",
      "texto",
      true,
    ),
    texto(
      "resultadosOutro",
      "Quais foram os principais resultados ou entregas observados desde o início das atividades?",
      "texto",
      true,
    ),
  ],
};

export const instrucoesPreenchimento = [
  "Preencher os campos abertos com o máximo de detalhe possível.",
  "Caso não haja informação disponível, assinalar “Não sei informar” ou “Não se aplica”.",
  "Para questões de múltipla escolha, marcar todas as alternativas aplicáveis.",
] as const;

export const orientacaoObservacoes =
  "Utilize este espaço para registrar qualquer informação adicional que considere relevante sobre o ambiente de inovação mapeado (ex.: parcerias estratégicas, desafios enfrentados, planos de expansão, etc.).";

const semInformacao = ["Não sei informar", "Não se aplica"];

export function conferirRespostasEspecificas(
  tipo: TipoAmbiente | null,
  entrada: Record<string, unknown>,
  completo: boolean,
) {
  const respostas: Record<string, ValorResposta> = {};
  const erros: Record<string, string> = {};

  function registrar(campo: string, valido: boolean, obrigatorio: boolean) {
    const valor = entrada[campo];
    if (valor == null || valor === "" || (valido && Array.isArray(valor) && valor.length === 0)) {
      if (completo && obrigatorio) erros[campo] = "Preencha este campo.";
    } else if (valido) {
      respostas[campo] = valor as ValorResposta;
    } else {
      erros[campo] = "Resposta inválida para esta pergunta.";
    }
  }

  function complemento(campo: string) {
    const valor = entrada[campo];
    registrar(campo, typeof valor === "string" && Boolean(valor.trim()), true);
    if (erros[campo]) erros[campo] = "Especifique a resposta.";
  }

  for (const pergunta of tipo ? perguntasPorTipo[tipo] : []) {
    const { id, opcoes = [] } = pergunta;
    const valor = entrada[id];
    const permitido = (item: unknown) => opcoes.some((opcao) => opcao.valor === item);
    const texto = typeof valor === "string" && Boolean(valor.trim());
    let valido: boolean;
    switch (pergunta.tipo) {
      case "texto":
        valido = texto;
        break;
      case "numero":
        valido = typeof valor === "string" && (/^\d+$/.test(valor) || semInformacao.includes(valor));
        break;
      case "escolha":
        valido = pergunta.selecao === "multipla"
          ? Array.isArray(valor) && valor.every(permitido) && new Set(valor).size === valor.length
          : permitido(valor);
        break;
      default:
        valido = typeof valor === "boolean" ||
          (typeof valor === "string" && semInformacao.includes(valor));
    }
    registrar(id, valido, !pergunta.opcional);
    if (pergunta.tipo === "simNaoDetalhe" && valor === true) complemento(`${id}_detalhe`);
    if (pergunta.tipo === "simNaoEscolha" && valor === true) {
      const campo = `${id}_opcao`;
      registrar(campo, permitido(entrada[campo]), true);
      if (opcoes.some((opcao) => opcao.valor === respostas[campo] && opcao.complemento)) {
        complemento(`${id}_detalhe`);
      }
    }
    if (pergunta.tipo === "escolha" && valido) {
      const selecionados = Array.isArray(valor) ? valor : [valor];
      for (const opcao of opcoes) {
        if (opcao.complemento && selecionados.includes(opcao.valor)) {
          complemento(`${id}_detalhe_${opcao.valor}`);
        }
      }
    }
  }
  return { respostas, erros };
}

export function validarPerguntas(tipo: TipoAmbiente, respostas: Record<string, unknown>) {
  return conferirRespostasEspecificas(tipo, respostas, true).erros;
}

