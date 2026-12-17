import { describe, expect, it } from "vitest";
import {
  rotuloContadorAprovacoes,
  rotuloHistorico,
  rotuloMes,
  rotuloSituacao,
  situacaoNucleo,
  tomDoNumero,
} from "@/data/painelCoordenacao.apresentacao";

describe("apresentação do painel da Coordenação", () => {
  it("traduz os identificadores OUVIR conhecidos e neutraliza os desconhecidos", () => {
    expect(rotuloHistorico("ouvir", "gestores_publicos")).toBe("Entrevista — Gestores Públicos");
    expect(rotuloHistorico("ouvir", "instrumento_novo")).toBe("Entrevista OUVIR");
  });

  it("apresenta status conhecidos e não expõe identificadores internos", () => {
    expect(rotuloSituacao("em_validacao")).toBe("Em validação");
    expect(rotuloSituacao("ajustes_solicitados")).toBe("Ajustes solicitados");
    expect(rotuloSituacao("status_interno_desconhecido")).toBe("Situação registrada");
  });

  it("deriva a situação do Núcleo somente dos totais existentes", () => {
    expect(situacaoNucleo(0, 0, 0)).toBe("sem-registros");
    expect(situacaoNucleo(3, 1, 1)).toBe("aguardando-analise");
    expect(situacaoNucleo(3, 0, 1)).toBe("em-elaboracao");
    expect(situacaoNucleo(3, 0, 3)).toBe("tudo-analisado");
  });

  it("diferencia visualmente zero e valores positivos e formata meses", () => {
    expect(tomDoNumero(0)).toBe("zero");
    expect(tomDoNumero(4)).toBe("positivo");
    expect(rotuloMes("2026-01")).toBe("jan");
    expect(rotuloMes("2026-12")).toBe("dez");
  });

  it("mantém o total de pendências disponível para o contador de navegação", () => {
    expect(rotuloContadorAprovacoes(0)).toBe("0");
    expect(rotuloContadorAprovacoes(1250)).toBe("1.250");
  });
});
