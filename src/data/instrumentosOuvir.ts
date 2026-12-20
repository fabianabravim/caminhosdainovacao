export type InstrumentoOuvirId =
  | "gestores_publicos"
  | "setor_produtivo"
  | "instituicoes_pesquisa_inovacao"
  | "inovadores";

export const instrumentosOuvir: { id: InstrumentoOuvirId; titulo: string; descricao: string; disponivel: boolean }[] = [
  { id: "gestores_publicos", titulo: "Gestores Públicos", descricao: "Escuta sobre políticas públicas, capacidades e desafios municipais de inovação.", disponivel: true },
  { id: "setor_produtivo", titulo: "Setor Produtivo", descricao: "Entrevistas com representantes do setor produtivo local.", disponivel: true },
  { id: "instituicoes_pesquisa_inovacao", titulo: "Instituições de Pesquisa e Inovação", descricao: "Escuta de universidades, institutos e organizações de pesquisa e inovação.", disponivel: true },
  { id: "inovadores", titulo: "Inovadores", descricao: "Entrevistas com empreendedores e iniciativas inovadoras do território.", disponivel: true },
];

export const versaoInstrumentoGestores = "1.0";
export const versaoInstrumentoSetorProdutivo = "1.0";

export interface PerguntaOuvir {
  id: string;
  numero: string;
  texto: string;
  apoio?: string;
}

export interface BlocoOuvir {
  titulo: string;
  orientacao?: string;
  perguntas: PerguntaOuvir[];
}

export const blocosGestoresPublicos: BlocoOuvir[] = [
  {
    titulo: "Bloco 1 – Percepção sobre inovação",
    perguntas: [{
      id: "q1_percepcao_inovacao", numero: "1",
      texto: "Na sua visão, o que significa “inovação” para o município e para a gestão pública local?",
      apoio: "Deixe o(a) entrevistado(a) responder livremente antes de apresentar o conceito adotado pelo projeto: para o Caminhos da Inovação, inovar é transformar ou incorporar conhecimentos em práticas, produtos, serviços e processos capazes de gerar valor para os territórios. A inovação, além da tecnologia, abrange soluções organizacionais, metodológicas, institucionais e novos modelos de negócio, com potencial de produzir impactos sociais, econômicos, culturais e/ou ambientais. Peça um exemplo concreto de algo que considere inovador no município. Se a pessoa disser que não sabe, registre isso (é um dado) e pergunte: “O que o município faz hoje de diferente ou de novo, em comparação com antes ou em comparação com outros municípios?”.",
    }],
  },
  {
    titulo: "Bloco 2 – Infraestrutura e apoio institucional",
    orientacao: "5. Considerando a equipe da Prefeitura como um todo:",
    perguntas: [
      { id: "q2_institucional", numero: "2", texto: "O município tem alguma secretaria, setor ou pessoa responsável por ciência, tecnologia e inovação? Existe algum programa ou política municipal voltada à inovação? Se sim, poderia descrever brevemente?" },
      { id: "q3_politica_lei", numero: "3", texto: "Existe programa, política municipal ou lei de incentivo à inovação? Se sim, poderia nos falar sobre?" },
      { id: "q4_parcerias", numero: "4", texto: "Desde 2023, o município firmou parcerias com o Estado, Sebrae, Fapes, Incaper, Findes ou outras instituições para estimular a inovação? Se sim, poderia citar as principais e o que resultou de cada uma. [possivelmente vai exigir consulta]" },
      { id: "q5_1_incentivador", numero: "5.1", texto: "Hoje, quem na Prefeitura mais apoia e puxa a agenda de inovação (o principal incentivador da ideia)?" },
      { id: "q5_2_pessoas_estrategicas", numero: "5.2", texto: "Pensando no fortalecimento da inovação no município, quais pessoas ou cargos da Prefeitura você considera estratégicos para esse processo?" },
      { id: "q5_3_sensibilizacao", numero: "5.3", texto: "Essas pessoas estão sensibilizadas e/ou mobilizadas para a temática?", apoio: "Registre nome, cargo e, se o(a) entrevistado(a) souber, a formação ou área de atuação dessas pessoas." },
    ],
  },
  {
    titulo: "Bloco 3 – Cultura da inovação",
    perguntas: [
      { id: "q6_cultura_inovacao", numero: "6", texto: "Que ações (eventos, editais, capacitações, feiras) o município promoveu desde 2023 ou promove para estimular uma cultura de inovação e empreendedorismo?" },
      { id: "q7_articulacao_educacao", numero: "7", texto: "Como o município se articula com escolas, universidades ou institutos técnicos presentes no território (quando houver)?" },
    ],
  },
  {
    titulo: "Bloco 4 – Vocações, potencialidades e desafios territoriais",
    perguntas: [
      { id: "q8_setores_potencial", numero: "8", texto: "Quais os principais setores econômicos ou potencialidades do município (exemplo, agricultura, turismo, indústria, comércio, serviços) que, na sua visão, têm mais potencial para inovar? Por esse setor se destaca no potencial para inovar no município?" },
      { id: "q9_desafios", numero: "9", texto: "Quais os principais desafios ou lacunas que o município enfrenta para fortalecer a inovação (infraestrutura, recursos, capacitação, internet etc.)?" },
      { id: "q10_potencial_inexplorado", numero: "10", texto: "Há algum potencial para inovação inexplorado no município? Se sim, poderia nos falar um pouco sobre?" },
    ],
  },
  {
    titulo: "Bloco 5 – Articulação regional",
    perguntas: [{ id: "q11_articulacao_regional", numero: "11", texto: "Como o(a) senhor(a) avalia a articulação do município com os demais municípios do núcleo territorial e com o Estado nessa agenda de inovação? Pode dar um ou mais exemplo (s)?" }],
  },
  {
    titulo: "Bloco 6 – Indicações (obrigatória)",
    perguntas: [{
      id: "q12_indicacao_inovadores", numero: "12",
      texto: "Pode indicar empreendedores, empresas ou iniciativas locais que sejam referência em inovação no município, para participarem da próxima etapa da pesquisa?",
      apoio: "Registre nome, contato e o motivo da indicação para cada inovador citado. Se a pessoa precisar consultar contatos, combine o envio posterior (WhatsApp ou e-mail).",
    }],
  },
];

/** Identificação compartilhada pelos quatro instrumentos de escuta. */
export const formasRealizacaoEntrevista = [
  { valor: "individual", rotulo: "Individual" },
  { valor: "dupla", rotulo: "Com outros Conectores" },
] as const;

export const camposIdentificacaoComunsOuvir = [
  { id: "forma_realizacao", label: "Forma de realização", tipo: "selecao" },
] as const;

export const camposIdentificacaoGestores = [
  { id: "municipio", label: "Município", tipo: "texto" },
  { id: "entrevistado", label: "Nome do(a) entrevistado(a)", tipo: "texto" },
  { id: "cargo_funcao", label: "Cargo/função", tipo: "texto" },
  { id: "secretaria_orgao", label: "Secretaria ou órgão de vínculo", tipo: "texto" },
  { id: "data_entrevista", label: "Data da entrevista", tipo: "data" },
  { id: "duracao_minutos", label: "Duração (minutos)", tipo: "numero" },
  { id: "formacao", label: "Formação (área e nível)", tipo: "texto" },
  { id: "tempo_cargo", label: "Tempo no cargo/função", tipo: "texto" },
] as const;

export const orientacoesInstrumentoGestores = [
  "Apresente-se, explique o projeto Caminhos da Inovação (IJSN/Fapes), o objetivo da entrevista e como as informações serão usadas em relatórios técnicos regionais e no painel público. Obtenha consentimento verbal para participação e, quando aplicável, para gravação e registro fotográfico.",
  "Sempre que possível, faça uma pré-entrevista breve para se apresentar, criar vínculo, confirmar a forma de aplicação e o consentimento para gravação. Pesquise previamente a entidade e o perfil do(a) entrevistado(a).",
  "Se houver complementação posterior, registre no questionário que a resposta foi complementada, com data e meio (WhatsApp ou e-mail).",
  "Pergunte primeiro o que a pessoa entende por inovação e registre a resposta tal como foi dada. “Não sei” também é um dado válido. Depois, explore o que faz de diferente, se há algo igual na região e que problema resolve.",
  "Use linguagem simples e exemplos do território sem induzir respostas. Evite repetir perguntas já respondidas e retome o tema com gentileza quando necessário.",
  "Em entrevistas virtuais, teste a conexão antes e tenha um telefone de contato reserva.",
];

export const fechamentoInstrumentoGestores = "Fechamento: agradecer e explicar os próximos passos (relatório técnico regional e painel territorial público).";

export const camposIdentificacaoSetorProdutivo = [
  { id: "entidade_nome", label: "Entidade (nome)", tipo: "texto" },
  { id: "entidade_tipo", label: "Tipo de entidade", tipo: "selecao" },
  { id: "municipio_sede", label: "Município-sede", tipo: "texto" },
  { id: "municipios_abrangencia", label: "Municípios de abrangência no núcleo", tipo: "texto" },
  { id: "associados_aproximado", label: "Número aproximado de associados/empresas representadas", tipo: "numero" },
  { id: "setor_predominante", label: "Setor econômico predominante dos associados (ex.: agropecuária, indústria, comércio, serviços, turismo)", tipo: "texto" },
  { id: "entrevistado", label: "Nome do(a) respondente", tipo: "texto" },
  { id: "cargo_funcao", label: "Cargo/função do(a) respondente", tipo: "texto" },
  { id: "gps", label: "Marcação de GPS", tipo: "texto" },
  { id: "formacao", label: "Formação (área e nível) do(a) entrevistado(a)", tipo: "texto" },
  { id: "tempo_cargo", label: "Tempo no cargo/função do(a) entrevistado(a)", tipo: "texto" },
  { id: "data_entrevista", label: "Data da entrevista", tipo: "data" },
  { id: "duracao_minutos", label: "Duração (minutos)", tipo: "numero" },
] as const;

export const tiposEntidadeSetorProdutivo = ["Associação comercial/industrial", "Cooperativa", "Sindicato patronal", "Outra"] as const;

export const notaMetodologicaInstrumentos = "A orientação é que durante o pré-teste sejam observadas: clareza das perguntas e tempo de aplicação. Ao final espera-se desse processo que os pesquisadores indiquem fragilidades dos instrumentos e sugiram alterações.";

export const notaTeoricaInstrumentos = `Partimos da unidade configurada pelo território. A concepção de território aparece aqui atravessada por fluxos culturais, genéticos, econômicos e ambientais, em interação constante entre as escalas locais e globais. Trata-se de perceber o espaço para além de sua configuração física, mas perpassado por relações de poder. Ressaltamos a configuração sociológica, composta a partir dos fluxos de diversas ordens na caracterização do espaço. Nas palavras do geógrafo Milton Santos (1999): “O território não é apenas o conjunto dos sistemas naturais e de sistemas de coisas superpostas. O território tem que ser entendido como o território usado, não o território em si. O território usado é o chão mais a identidade. A identidade é o sentimento de pertencer àquilo que nos pertence. O território é o fundamento do trabalho, o lugar da residência, das trocas materiais e espirituais e do exercício da vida.” (1999, p. 8)

O território é delimitado por seus limites político-administrativos e suas fronteiras. Os limites de um município, uma região, um estado ou país são definidos a partir da busca por um detalhamento refinado, tendo em vista as tensões econômicas e militares comuns. A fronteira se caracteriza mais por zonas e menos por linhas, uma vez que aquelas são mais fluidas (FOLETO, 2019). Em síntese, território é um: Espaço delimitado que estabelece conexão com outros territórios, atravessado por fluxos culturais, genéticos, econômicos e ambientais, em interação constante entre as escalas locais e globais. Trata-se de perceber o espaço para além de sua configuração física, mas perpassado por relações de poder. Pode ter abrangência local, municipal(is) (não se limitando ao município onde ocorre a inovação), regional, estadual, nacional, internacional, a depender da escala e fluxos de análise. Nossa hipótese é que para a geração de impacto e valores no território, no projeto Caminhos da Inovação, sejam consideradas as escalas local, municipal(is) e estadual, mas caso o entrevistado cite as demais escalas – nacional e internacional – devemos registrar o dado.`;

export const referenciasNotaTeoricaInstrumentos = `FOLETO, Leonardo. Entre linhas e fronteiras: a questão lindeira entre os estados do Espírito Santo e Minas Gerais (1911-1963). Dissertação (Mestrado em História). Universidade Federal do Espírito Santo, Centro de Ciências Humanas e Naturais – UFES/CCHN. Vitória, 2019, 168f. Disponível em: http://portais4.ufes.br/posgrad/teses/tese_10738_LEONARDO%20Z%20FOLETTO%20%28FINAL%29.pdf. Acessado em 06 jul 2020.
INSTITUTO JONES DOS SANTOS NEVES – IJSN. Diagnóstico Desenvolvimento Regional Sustentável - DRS Arranjo 2 (Microrregiões Caparaó, Central Serrana e Sudoeste Serrana), Vitória, 2020. Documento interno, não publicado.
SANTOS, Milton. O Dinheiro e o Território. Conferência de inauguração do Mestrado em Geografia da Universidade Federal Fluminense. GEOgraphia – Ano. 1 – No 1 – 1999.`;

export const orientacoesGeraisInstrumentos = [
  "Abertura padrão: apresentar-se, explicar o projeto Caminhos da Inovação (IJSN/Fapes) – pitch de um minuto que Camila Dalla conduziu –, o objetivo da entrevista, como as informações serão usadas (relatórios técnicos regionais e painel público) e obter consentimento verbal para participação e, quando aplicável, gravação e registro fotográfico.",
  "Registrar sempre: núcleo territorial, município, nome e cargo/função do entrevistado, data, forma de aplicação (presencial, telefone, videochamada) e duração.",
  "Ao final dos Instrumentos 1, 2 e 3, nunca pular a pergunta de indicação de empreendedores - ela é obrigatória e alimenta o Instrumento 4.",
  "Todos os questionários devem ser digitados e salvos em pdf. O termo de consentimento livre e esclarecido deve ser enviado juntamente com o questionário e os apontamentos registrados no caderno de campo.",
  "Pré-entrevista (sempre que possível): antes da entrevista, faça um contato breve (mensagem ou ligação de até 10 minutos) para se apresentar, criar vínculo, confirmar a forma de aplicação e o consentimento para gravação. Pesquise antes (internet, redes sociais) a entidade ou iniciativa e, se possível, o perfil do(a) entrevistado(a).",
  "Complementação posterior: se o(a) entrevistado(a) não lembrar de dados, nomes ou contatos no momento, combine o envio posterior por WhatsApp ou e-mail e registre no questionário que a resposta foi complementada (data e meio).",
  "Conceito de inovação: pergunte primeiro o que o(a) entrevistado(a) entende por inovação e registre a resposta tal como foi dada; “não sei” também é um dado válido para a pesquisa. Depois, siga com as perguntas de apoio (o que faz de diferente, se existe algo igual na região, que problema resolve).",
  "Linguagem simples e sem indução: adapte a fala ao vocabulário do(a) entrevistado(a). Quando um termo técnico não for compreendido (potencialidade econômica, infraestrutura, spin-off, NIT etc.), use a explicação entre parênteses ou no apoio ao entrevistador. Ao dar exemplos, ofereça sempre mais de uma possibilidade e cuide da entonação, para não sugerir a resposta esperada - cuidado redobrado quando houver proximidade com o(a) entrevistado(a).",
  "Adaptação ao território: os instrumentos valem para todo o Espírito Santo, mas os territórios são diferentes (mais industriais, rurais, turísticos ou criativos). Use exemplos da realidade local ao explicar as perguntas.",
  "Evitar repetição e controlar o tempo: leia o roteiro inteiro antes da entrevista. Se uma pergunta já foi respondida, não a repita: retome o que foi dito (“O(A) senhor(a) comentou que..., gostaria de acrescentar algo?”) e registre no item correspondente. Se a conversa se afastar do tema, retome a pergunta com gentileza.",
  "Entrevistas virtuais: teste a conexão antes e tenha um telefone de contato reserva; se o vídeo falhar, siga por chamada de voz.",
  "NÃO ESQUEÇAM DO CADERNO DE CAMPO (anotações das impressões e captação daquilo que não foi dito pelo entrevistado) – essas anotações devem ser digitadas e enviadas junto com o questionário.",
];
export const conceitoInovacaoInstrumentos = "Para o Caminhos da Inovação, inovar é transformar ou incorporar conhecimentos em práticas, produtos, serviços, processos, capazes de gerar valor para os territórios. A inovação, além da tecnologia, abrange soluções organizacionais, metodológicas, institucionais e novos modelos de negócio, com potencial de produzir impactos sociais, econômicos, culturais e/ou ambientais.";
export const telefoneIjsnInstrumentos = "27 3636 - 1633";

export const blocosSetorProdutivo: BlocoOuvir[] = [
  { titulo: "Bloco 1 – Percepção sobre inovação", perguntas: [{ id: "sp_q1_percepcao_inovacao", numero: "1", texto: "Para o(a) senhor(a), o que é inovação? Pode dar um exemplo de algo inovador no setor ou na região?", apoio: "Registre a resposta tal como foi dada (inclusive “não sei”). Se a pessoa não souber ou hesitar, pergunte: “O que vocês fazem hoje de diferente do que faziam antes, ou do que se faz em outros lugares?”, “Existe algo parecido na região?” e “Que problema isso resolve?”. Não apresente o conceito do projeto antes da resposta espontânea." }] },
  { titulo: "Bloco 2 – Estrutura e serviços da entidade", perguntas: [
    { id: "sp_q2_servicos_entidade", numero: "2", texto: "A entidade oferece algum serviço de apoio à inovação para seus associados (capacitação, crédito, feiras, consultoria, networking)? Se sim, quais?" },
    { id: "sp_q3_programas_fomento", numero: "3", texto: "A entidade já participou de algum programa estadual ou federal de fomento à inovação (Sebrae, Fapes, Findes, Incaper, outro)? Se sim, qual(is)? O que foi feito em cada um e qual foi o resultado?" },
  ] },
  { titulo: "Bloco 3 – Ambiente de negócios", perguntas: [
    { id: "sp_q4_obstaculos", numero: "4", texto: "Quais os principais obstáculos que as empresas do setor enfrentam para inovar no território (acesso a crédito, tecnologia, mão de obra qualificada, burocracia, outro)? Poderia nos oferecer mais informações sobre cada um deles?", apoio: "Estimule o entrevistado a citar ao menos 3 obstáculos e também a detalhar esses obstáculos. Ex: maior obstáculo é acesso a crédito. Pergunta acessória: Mas o que impede as empresas a acessarem o crédito?" },
    { id: "sp_q5_infraestrutura", numero: "5", texto: "Como avalia a infraestrutura disponível para apoiar a inovação – tanto o que a própria entidade disponibiliza quanto a disponibilizada pelo município e na região (internet, espaços físicos, transporte, energia, laboratórios)? O que poderia melhorar?", apoio: "Registre separadamente o que se refere à entidade e o que se refere ao município/região." },
  ] },
  { titulo: "Bloco 4 – Vocações e potencialidades", perguntas: [
    { id: "sp_q6_inovacoes_setor", numero: "6", texto: "Quais os produtos, serviços ou processos que mais têm se destacado ou inovado no setor desde 2023? Cite os principais exemplos. [possivelmente vai exigir consulta]" },
    { id: "sp_q7_potencialidades", numero: "7", texto: "Quais potencialidades econômicas do território (aquilo que a região já faz bem ou pelo que é conhecida - por exemplo, agricultura, turismo, indústria, comércio, serviços) o(a) senhor(a) considera terem maior potencial para inovação?" },
  ] },
  { titulo: "Bloco 5 – Lacunas", perguntas: [
    { id: "sp_q8_lacunas", numero: "8", texto: "Na sua visão, o que falta para o setor inovar mais no território?" },
    { id: "sp_q9_potencial_inexplorado", numero: "9", texto: "Há algum potencial para inovação inexplorado no município? Se sim, poderia nos falar um pouco sobre?" },
  ] },
  { titulo: "Bloco 6 – Indicações (obrigatória)", perguntas: [{ id: "sp_q10_indicacoes", numero: "10", texto: "Pode indicar empresas ou empreendedores associados que sejam referência em inovação, para a próxima etapa da pesquisa?", apoio: "Registrar nome, contato e o motivo da indicação para cada inovador citado. Se a pessoa precisar consultar contatos, combine o envio posterior (WhatsApp ou e-mail)." }] },
];

export const fechamentoInstrumentoSetorProdutivo = "Fechamento: agradecer e explicar os próximos passos (relatório técnico regional e painel territorial público).*\n\n* OBS: os dados, ao final, serão disponibilizados na página do Instituto Jones dos Santos Neves - https://ijsn.es.gov.br/";
