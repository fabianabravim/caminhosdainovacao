import { describe, expect, it } from "vitest";
import { apresentacaoSituacaoAprovacao, classificarRegistroAprovacao, contarPorJornada, contarRegistrosDoTipoAprovacao, diasDesdeEnvio, ehPendenteAprovacao, mensagemVaziaTipoAprovacao, opcoesTipoAprovacao, ordenarPorEnvioMaisAntigo, rotuloOpcaoTipoAprovacao, tituloRegistroAprovacao, valorTipoAprovacaoDoRegistro } from "@/data/centralAprovacoes.jornadas";

const base = { id: "1", titulo: "Registro", status: "pendente_validacao", nucleoId: "n1", conectorId: "c1", enviadoEm: "2026-12-17" };

describe("classificação das filas da Central por jornada", () => {
  it("oferece as nove opções oficiais agrupáveis mesmo sem registros na fila", () => {
    expect(opcoesTipoAprovacao).toHaveLength(9);
    expect(opcoesTipoAprovacao.filter((opcao) => opcao.movimento === "reconhecer").map((opcao) => opcao.titulo)).toEqual(["Mapeamento de ambientes", "Mapeamento de suporte"]);
    expect(opcoesTipoAprovacao.filter((opcao) => opcao.movimento === "ouvir").map((opcao) => opcao.titulo)).toEqual(["Gestores Públicos", "Setor Produtivo", "Instituições de Pesquisa e Inovação", "Inovadores"]);
    expect(opcoesTipoAprovacao.filter((opcao) => opcao.movimento === "traduzir").map((opcao) => opcao.titulo)).toEqual(["Mapeamento de Oportunidades", "Mapeamento de Lacunas"]);
    expect(opcoesTipoAprovacao.filter((opcao) => opcao.movimento === "articular").map((opcao) => opcao.titulo)).toEqual(["Articulações Realizadas"]);
  });

  it("formata contadores zero, omite contagens indisponíveis e gera estado vazio do tipo", () => {
    const ambientes = opcoesTipoAprovacao.find((opcao) => opcao.titulo === "Mapeamento de ambientes")!;
    expect(contarRegistrosDoTipoAprovacao([], ambientes)).toBe(0);
    expect(rotuloOpcaoTipoAprovacao(ambientes, 0)).toBe("Mapeamento de ambientes (0)");
    expect(rotuloOpcaoTipoAprovacao(ambientes)).toBe("Mapeamento de ambientes");
    expect(mensagemVaziaTipoAprovacao(ambientes)).toBe("Nenhum Mapeamento de ambientes aguardando análise.");
  });

  it("mapeia os registros para a opção de tipo configurada, sem criar opções para legados", () => {
    const ambiente = classificarRegistroAprovacao({ ...base, tipo: "ambiente" });
    const legado = classificarRegistroAprovacao({ ...base, tipo: "atividade", missaoId: "des-iniciativa" });
    expect(valorTipoAprovacaoDoRegistro(ambiente)).toBe(opcoesTipoAprovacao.find((opcao) => opcao.fonte === "ambientes")?.valor);
    expect(valorTipoAprovacaoDoRegistro(legado)).toBeUndefined();
  });

  it("não exibe o código interno de instrumento ou missão e apresenta nomes institucionais", () => {
    const entrevista = classificarRegistroAprovacao({ ...base, tipo: "ouvir", titulo: "gestores_publicos" });
    const atividade = classificarRegistroAprovacao({ ...base, tipo: "atividade", missaoId: "missao-antiga-interna" });
    expect(tituloRegistroAprovacao(entrevista)).toBe("Entrevista · Gestores Públicos");
    expect(tituloRegistroAprovacao(atividade)).toBe("Atividade · Missão anterior");
  });

  it("ordena os registros do mais antigo para o mais recente e calcula dias decorridos", () => {
    const ordenados = ordenarPorEnvioMaisAntigo([{ enviadoEm: "2026-12-16" }, { enviadoEm: "2026-12-10" }]);
    expect(ordenados.map(({ enviadoEm }) => enviadoEm)).toEqual(["2026-12-10", "2026-12-16"]);
    expect(diasDesdeEnvio("2026-12-10T12:00:00", new Date("2026-12-12T12:00:00"))).toBe(2);
  });

  it("apresenta estados textuais consistentes para os selos de situação", () => {
    expect(apresentacaoSituacaoAprovacao("em_validacao")).toEqual({ rotulo: "Em validação", estilo: "pendente" });
    expect(apresentacaoSituacaoAprovacao("ajustes_solicitados")).toEqual({ rotulo: "Ajustes solicitados", estilo: "ajustes" });
    expect(apresentacaoSituacaoAprovacao("aprovada")).toEqual({ rotulo: "Aprovado", estilo: "aprovado" });
    expect(apresentacaoSituacaoAprovacao("status_desconhecido").rotulo).toBe("Aguardando análise");
  });

  it("atribui Ambientes e Suporte a Reconhecer, entrevistas a Ouvir e atividades pela missão explícita", () => {
    expect(classificarRegistroAprovacao({ ...base, tipo: "ambiente" }).jornada).toBe("reconhecer");
    expect(classificarRegistroAprovacao({ ...base, tipo: "suporte" }).jornada).toBe("reconhecer");
    expect(classificarRegistroAprovacao({ ...base, tipo: "ouvir" }).jornada).toBe("ouvir");
    expect(classificarRegistroAprovacao({ ...base, tipo: "atividade", missaoId: "des-mapeamento-oportunidades" }).jornada).toBe("traduzir");
    expect(classificarRegistroAprovacao({ ...base, tipo: "atividade", missaoId: "tra-articulacoes-realizadas" }).jornada).toBe("articular");
  });

  it("classifica missão ausente ou desconhecida como sem jornada", () => {
    expect(classificarRegistroAprovacao({ ...base, tipo: "atividade", missaoId: null }).jornada).toBe("sem-jornada");
    expect(classificarRegistroAprovacao({ ...base, tipo: "atividade", missaoId: "missao-nao-mapeada" }).jornada).toBe("sem-jornada");
  });

  it("conta pendências por jornada sem duplicar registros e só conta status pendentes", () => {
    const filas = [
      classificarRegistroAprovacao({ ...base, id: "a", tipo: "ambiente" }),
      classificarRegistroAprovacao({ ...base, id: "b", tipo: "ouvir" }),
      classificarRegistroAprovacao({ ...base, id: "c", tipo: "atividade", missaoId: null }),
    ];
    expect(contarPorJornada(filas)).toMatchObject({ todas: 3, reconhecer: 1, ouvir: 1, "sem-jornada": 1, traduzir: 0, articular: 0 });
    expect(ehPendenteAprovacao("pendente_validacao")).toBe(true);
    expect(ehPendenteAprovacao("aprovada")).toBe(false);
  });
});
