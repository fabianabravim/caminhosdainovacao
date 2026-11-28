import { nucleos } from "./nucleos";

export interface FonteTerritorial {
  titulo: string;
  referencia: string;
  url?: string;
}

export type ValidacaoInformacao =
  { status: "pendente" } | { status: "validado"; responsavel: string; data: string };

export interface InformacaoTerritorial<T> {
  valor: T;
  fontes: FonteTerritorial[];
  validacao: ValidacaoInformacao;
}

export interface IniciativaTerritorial {
  titulo: string;
  resumo: string;
}

export interface ComposicaoMunicipal {
  municipios: InformacaoTerritorial<string>[];
  abrangencia: "parcial" | "completa";
  fontes: FonteTerritorial[];
  validacaoConjunto: ValidacaoInformacao;
}

export type AprovacaoFicha =
  | { status: "pendente" }
  | {
      status: "aprovada";
      revisaoAprovada: number;
      assinaturaConteudo: string;
      fontes: FonteTerritorial[];
      responsavel: string;
      data: string;
    };

export interface FichaTerritorial {
  revisao: number;
  /** Texto institucional sobre características, vocações e potencialidades. */
  sinteseTerritorial: InformacaoTerritorial<string> | null;
  composicaoMunicipal: ComposicaoMunicipal | null;
  iniciativas: InformacaoTerritorial<IniciativaTerritorial>[];
  rascunhos: {
    sinteses: InformacaoTerritorial<string>[];
    composicoesMunicipais: ComposicaoMunicipal[];
    iniciativas: InformacaoTerritorial<IniciativaTerritorial>[];
  };
  aprovacaoFicha: AprovacaoFicha;
}

export interface ConteudoPublicadoTerritorial {
  sinteseTerritorial: InformacaoTerritorial<string>;
  composicaoMunicipal: ComposicaoMunicipal | null;
  iniciativas: InformacaoTerritorial<IniciativaTerritorial>[];
}

export type CadastroTerritorial = Readonly<Partial<Record<string, FichaTerritorial>>>;

export function criarFichaPendente(): FichaTerritorial {
  return {
    revisao: 1,
    sinteseTerritorial: null,
    composicaoMunicipal: null,
    iniciativas: [],
    rascunhos: { sinteses: [], composicoesMunicipais: [], iniciativas: [] },
    aprovacaoFicha: { status: "pendente" },
  };
}

/**
 * Conteúdo editorial independente da cartografia, por ID existente. Sem dados semeados.
 * Cada informação e o conjunto municipal exigem fonte, responsável e data YYYY-MM-DD.
 * A instituição confirma a completude municipal e a qualidade da síntese; o código
 * confere os registros, mas não autentica a aprovação ou os documentos.
 *
 * Fluxo: preparar em rascunhos; validar informações; promover para os campos ativos;
 * incrementar revisao quando mudar a edição publicada; registrar aprovação expressa
 * da ficha e sua assinatura usando gerarAssinaturaConteudo. Essa função não aprova.
 * Trabalhos pendentes ficam em rascunhos sem alterar revisao da edição publicada.
 * A assinatura inclui somente a projeção publicável, nunca os rascunhos.
 */
const cadastroEditorial: Partial<Record<string, FichaTerritorial>> = {};

export const territoriosConteudo: Record<string, FichaTerritorial> = Object.fromEntries(
  nucleos.map(({ id }) => [id, cadastroEditorial[id] ?? criarFichaPendente()]),
);

export function fontePreenchida(fonte: FonteTerritorial) {
  return Boolean(fonte.titulo.trim() && fonte.referencia.trim());
}

function registroAprovacaoValido(
  registro: { responsavel: string; data: string },
  fontes: FonteTerritorial[],
) {
  return (
    Boolean(registro.responsavel.trim()) &&
    /^\d{4}-\d{2}-\d{2}$/.test(registro.data) &&
    Number.isFinite(Date.parse(registro.data)) &&
    new Date(registro.data).toISOString().slice(0, 10) === registro.data &&
    fontes.some(fontePreenchida)
  );
}

function informacaoValidada<T>(informacao: InformacaoTerritorial<T>) {
  return (
    informacao.validacao.status === "validado" &&
    registroAprovacaoValido(informacao.validacao, informacao.fontes)
  );
}

function textoValidado(item: InformacaoTerritorial<string>) {
  return informacaoValidada(item) && Boolean(item.valor.trim());
}

// Explicit properties give a canonical key order; drafts and unused sources never enter.
function fontesPublicaveis(fontes: FonteTerritorial[]) {
  return fontes.filter(fontePreenchida).map((fonte) => {
    const url = urlReferenciaPublica(fonte.url);
    return { titulo: fonte.titulo, referencia: fonte.referencia, ...(url ? { url } : {}) };
  });
}

function informacaoPublicavel<T>(
  item: InformacaoTerritorial<T>,
  valor: T,
): InformacaoTerritorial<T> {
  return {
    valor,
    fontes: fontesPublicaveis(item.fontes),
    validacao:
      item.validacao.status === "validado"
        ? { status: "validado", responsavel: item.validacao.responsavel, data: item.validacao.data }
        : { status: "pendente" },
  };
}

function composicaoPublicavel(composicao: ComposicaoMunicipal | null): ComposicaoMunicipal | null {
  if (
    !composicao ||
    composicao.abrangencia !== "completa" ||
    composicao.validacaoConjunto.status !== "validado" ||
    !registroAprovacaoValido(composicao.validacaoConjunto, composicao.fontes) ||
    composicao.municipios.length === 0 ||
    !composicao.municipios.every(textoValidado)
  )
    return null;
  const nomes = composicao.municipios.map(({ valor }) => valor.trim().toLocaleLowerCase("pt-BR"));
  if (new Set(nomes).size !== nomes.length) return null;
  return {
    municipios: composicao.municipios.map((item) => informacaoPublicavel(item, item.valor)),
    abrangencia: "completa",
    fontes: fontesPublicaveis(composicao.fontes),
    validacaoConjunto: {
      status: "validado",
      responsavel: composicao.validacaoConjunto.responsavel,
      data: composicao.validacaoConjunto.data,
    },
  };
}

function projetarConteudoPublicavel(ficha: FichaTerritorial): ConteudoPublicadoTerritorial | null {
  if (!ficha.sinteseTerritorial || !textoValidado(ficha.sinteseTerritorial)) return null;
  return {
    sinteseTerritorial: informacaoPublicavel(
      ficha.sinteseTerritorial,
      ficha.sinteseTerritorial.valor,
    ),
    composicaoMunicipal: composicaoPublicavel(ficha.composicaoMunicipal),
    iniciativas: ficha.iniciativas
      .filter(
        (item) => informacaoValidada(item) && item.valor.titulo.trim() && item.valor.resumo.trim(),
      )
      .map((item) =>
        informacaoPublicavel(item, { titulo: item.valor.titulo, resumo: item.valor.resumo }),
      ),
  };
}

function nucleoExistente(id: string) {
  return nucleos.some((nucleo) => nucleo.id === id);
}

/**
 * Assinatura editorial por serialização canônica e comparação exata, sem hash sujeito
 * a colisões, dependências ou serviço externo. Não é assinatura digital/autenticação.
 * Armazenar literalmente o retorno na aprovação: ID, revisão, conteúdo, fontes e
 * validações dos itens publicados ficam vinculados. Retorna null sem síntese válida.
 */
export function gerarAssinaturaConteudo(id: string, ficha: FichaTerritorial): string | null {
  if (!nucleoExistente(id) || !Number.isSafeInteger(ficha.revisao) || ficha.revisao < 1)
    return null;
  const conteudo = projetarConteudoPublicavel(ficha);
  return conteudo
    ? `territorio-v1:${JSON.stringify({ id, revisao: ficha.revisao, conteudo })}`
    : null;
}

export function obterConteudoValidado(
  id: string,
  cadastro: CadastroTerritorial = territoriosConteudo,
): ConteudoPublicadoTerritorial | null {
  const ficha = cadastro[id];
  if (!ficha || !nucleoExistente(id)) return null;
  const aprovacao = ficha.aprovacaoFicha;
  if (
    aprovacao.status !== "aprovada" ||
    !registroAprovacaoValido(aprovacao, aprovacao.fontes) ||
    aprovacao.revisaoAprovada !== ficha.revisao
  )
    return null;
  const assinaturaAtual = gerarAssinaturaConteudo(id, ficha);
  if (!assinaturaAtual || aprovacao.assinaturaConteudo !== assinaturaAtual) return null;
  return projetarConteudoPublicavel(ficha);
}

export function experienciaTerritorialPronta(cadastro: CadastroTerritorial = territoriosConteudo) {
  return nucleos.every(({ id }) => obterConteudoValidado(id, cadastro) !== null);
}

export function urlReferenciaPublica(url?: string) {
  if (!url) return undefined;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" || parsed.protocol === "http:" ? parsed.href : undefined;
  } catch {
    return undefined;
  }
}
