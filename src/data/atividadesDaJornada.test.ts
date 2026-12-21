import { describe, expect, it } from "vitest";
import {
  consolidarAtividadesDaJornada,
  itensDoFiltro,
  type EntrevistaJornada,
  type ParticipacaoOuvirJornada,
} from "@/data/atividadesDaJornada";
import type { AtividadeRegistrada, RegistroJornada } from "@/types";

const autorId = "conector-1";

function atividade(id: string, status: string, extra: Partial<AtividadeRegistrada> = {}): AtividadeRegistrada {
  return {
    id, conectorId: autorId, tipoId: "mapeamento_oportunidades", missaoId: "des-mapeamento-oportunidades",
    fonteContribuicao: "mapeamento_oportunidades", status: status as AtividadeRegistrada["status"],
    criadoEm: "2026-12-01T12:00:00.000Z", data: "2026-12-01", municipio: "Serra", local: "", titulo: `Atividade ${id}`,
    descricao: "", atores: "", resultados: "", observacoes: "", localizacao: "", missoesRelacionadas: [], ...extra,
  };
}

function registro(id: string, status: string, criadoEm: string, prefixo: string): RegistroJornada {
  return {
    id: `${prefixo}-${id}`, missaoId: "m", fonte: "ambientes" as RegistroJornada["fonte"], titulo: `${prefixo} ${id}`, descricao: "", data: "",
    local: "", atores: "", resultado: "", localizacao: "", municipio: "Cariacica",
    statusValidacao: status as RegistroJornada["statusValidacao"], criadoEm,
  };
}

function entrevista(id: string, status: string, atualizado: string, extra: Partial<EntrevistaJornada> = {}): EntrevistaJornada {
  return { id, conector_id: autorId, instrumento: "gestores_publicos", status, criado_em: atualizado, atualizado_em: atualizado, resposta: { identificacao: { municipio: "Viana" } }, ...extra };
}

const participacao: ParticipacaoOuvirJornada = {
  entrevista_id: "ent-outro", instrumento: "setor_produtivo", autor_nome: "Ana", situacao: "pendente_validacao", pontos: 30, data: "2026-12-06T12:00:00.000Z",
};

function base(extra: Partial<Parameters<typeof consolidarAtividadesDaJornada>[0]> = {}) {
  return consolidarAtividadesDaJornada({
    autorId,
    atividades: [atividade("a1", "aprovada", { criadoEm: "2026-12-02T12:00:00.000Z" })],
    compartilhadas: [],
    ambientes: [registro("1", "em_validacao", "2026-12-03T12:00:00.000Z", "mapeamento-ambiente")],
    suportes: [registro("1", "ajustes_solicitados", "2026-12-04T12:00:00.000Z", "mapeamento-suporte")],
    entrevistas: [entrevista("ent-1", "aprovada", "2026-12-05T12:00:00.000Z")],
    participacoesOuvir: [participacao],
    ...extra,
  });
}

describe("consolidarAtividadesDaJornada", () => {
  it("lista um item por fonte em Todas, com id estável, rótulo e data decrescente", () => {
    const itens = base();
    expect(itens.map((i) => i.id)).toEqual([
      "participacao-ouvir:ent-outro",
      "ouvir:ent-1",
      "suporte:mapeamento-suporte-1",
      "ambiente:mapeamento-ambiente-1",
      "atividade:a1",
    ]);
    expect(itens.map((i) => i.rotuloFonte)).toEqual([
      "Participação — Ouvir", "Escuta — Ouvir", "Mapeamento de suporte", "Ambiente de inovação", "Oportunidade",
    ]);
    const ouvir = itens.find((i) => i.fonte === "ouvir")!;
    expect(ouvir.titulo).toBe("Entrevista com Gestores Públicos");
    expect(ouvir.municipio).toBe("Viana");
    expect(itensDoFiltro(itens, "todas")).toHaveLength(5);
  });

  it.each(["enviada", "em_validacao", "pendente_validacao"])("%s entra em Em validação", (status) => {
    const itens = consolidarAtividadesDaJornada({
      autorId, atividades: [], compartilhadas: [], participacoesOuvir: [],
      ambientes: [registro("1", status, "2026-12-03T12:00:00.000Z", "mapeamento-ambiente")],
      suportes: [registro("1", status, "2026-12-03T12:00:00.000Z", "mapeamento-suporte")],
      entrevistas: [entrevista("e", status, "2026-12-03T12:00:00.000Z")],
    });
    expect(itensDoFiltro(itens, "em_validacao")).toHaveLength(3);
    expect(itensDoFiltro(itens, "aprovada")).toHaveLength(0);
  });

  it.each(["em_validacao", "enviada"])("atividade %s entra em Em validação", (status) => {
    const itens = base({ atividades: [atividade("a", status)], ambientes: [], suportes: [], entrevistas: [], participacoesOuvir: [] });
    expect(itensDoFiltro(itens, "em_validacao").map((i) => i.id)).toEqual(["atividade:a"]);
  });

  it.each(["aprovado", "aprovada"])("%s entra em Aprovadas", (status) => {
    const itens = consolidarAtividadesDaJornada({
      autorId, atividades: [atividade("a", "aprovada")], compartilhadas: [], participacoesOuvir: [],
      ambientes: [registro("1", status, "2026-12-03T12:00:00.000Z", "mapeamento-ambiente")],
      suportes: [], entrevistas: [entrevista("e", status, "2026-12-03T12:00:00.000Z")],
    });
    expect(itensDoFiltro(itens, "aprovada")).toHaveLength(3);
  });

  it("ajustes solicitados entram só no filtro próprio", () => {
    const itens = base({
      atividades: [atividade("a", "ajustes_solicitados")],
      ambientes: [registro("1", "ajustes_solicitados", "2026-12-03T12:00:00.000Z", "mapeamento-ambiente")],
      entrevistas: [entrevista("e", "ajustes_solicitados", "2026-12-03T12:00:00.000Z")],
      participacoesOuvir: [],
    });
    expect(itensDoFiltro(itens, "ajustes_solicitados")).toHaveLength(4);
    expect(itensDoFiltro(itens, "em_validacao")).toHaveLength(0);
  });

  it("rascunho só aparece em Todas e só para atividades próprias", () => {
    const itens = base({
      atividades: [atividade("propria", "rascunho")],
      compartilhadas: [atividade("alheia", "rascunho", { conectorId: "outro", conectorParticipanteId: autorId })],
      ambientes: [registro("1", "rascunho", "2026-12-03T12:00:00.000Z", "mapeamento-ambiente")],
      suportes: [],
      entrevistas: [entrevista("e", "rascunho", "2026-12-03T12:00:00.000Z")],
      participacoesOuvir: [],
    });
    expect(itens.map((i) => i.id)).toEqual(["atividade:propria"]);
    for (const filtro of ["em_validacao", "aprovada", "ajustes_solicitados"] as const) expect(itensDoFiltro(itens, filtro)).toHaveLength(0);
  });

  it("conta de teste / demonstrativo: Ambientes, Suporte e Ouvir próprios ficam fora", () => {
    const itens = base({ excluirRegistrosDoAutor: true });
    expect(itens.map((i) => i.fonte).sort()).toEqual(["atividade", "participacao_ouvir"]);
  });

  it("não duplica atividade própria que também chega como compartilhada", () => {
    const propria = atividade("a1", "aprovada");
    const itens = base({ atividades: [propria], compartilhadas: [propria], ambientes: [], suportes: [], entrevistas: [], participacoesOuvir: [] });
    expect(itens).toHaveLength(1);
  });

  it("define o destino de cada fonte", () => {
    const itens = base({
      atividades: [
        atividade("lac", "aprovada", { missaoId: "des-mapeamento-lacunas" }),
        atividade("art", "aprovada", { missaoId: "tra-articulacoes-realizadas" }),
        atividade("opo", "aprovada"),
      ],
    });
    const destino = (id: string) => itens.find((i) => i.id === id)?.destino;
    expect(destino("atividade:lac")).toEqual({ tipo: "modal", rota: "/mapeamento-lacunas", id: "lac" });
    expect(destino("atividade:art")).toEqual({ tipo: "modal", rota: "/articulacoes-realizadas", id: "art" });
    expect(destino("atividade:opo")).toEqual({ tipo: "modal" });
    expect(destino("ambiente:mapeamento-ambiente-1")).toEqual({ tipo: "area", rotulo: "Abrir em Ambientes de inovação", rota: "/mapeamento-ambiente" });
    expect(destino("suporte:mapeamento-suporte-1")).toEqual({ tipo: "area", rotulo: "Abrir em Mapeamento de suporte", rota: "/mapeamento-suporte" });
    expect(destino("ouvir:ent-1")).toEqual({ tipo: "area", rotulo: "Abrir em Ouvir", rota: "/ouvir", instrumento: "gestores_publicos" });
    expect(destino("participacao-ouvir:ent-outro")).toEqual({ tipo: "nenhum" });
  });
});
