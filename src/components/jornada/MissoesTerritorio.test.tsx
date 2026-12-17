import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MissoesTerritorio } from "@/components/jornada/MissoesTerritorio";
import { missoesTerritorio } from "@/data/missoes.config";
import { missoesDoMovimento } from "@/data/movimentos";

const { abrirMissao } = vi.hoisted(() => ({ abrirMissao: vi.fn() }));

afterEach(cleanup);

vi.mock("@/context/meuNucleoBase", () => ({
  useMeuNucleo: () => ({
    missoesPorMovimento: (movimento: string) => missoesDoMovimento(missoesTerritorio, movimento as "reconhecer" | "ouvir" | "traduzir" | "articular").map((missao) => ({
      ...missao, status: "nao_iniciada" as const, registrosEmAjuste: 0, registrosEmValidacao: 0,
    })),
  }),
}));
vi.mock("@/components/jornada/registroAtividadeBase", () => ({
  useRegistroAtividade: () => ({ abrirMissao }),
}));
vi.mock("@/components/jornada/EtapaOuvir", () => ({ EtapaOuvir: () => null }));

describe("cards do movimento Articular", () => {
  it("apresenta somente Articulações Realizadas por 50 XP e não oferece as quatro missões retiradas", () => {
    abrirMissao.mockClear();
    render(<MissoesTerritorio />);
    const cardRealizadas = screen.getByRole("heading", { name: "Articulações Realizadas" }).closest("article");
    expect(cardRealizadas).toBeTruthy();
    expect(within(cardRealizadas as HTMLElement).getByText("+50 XP")).toBeTruthy();
    for (const titulo of [
      "Registrar nova articulação",
      "Promover conexão entre atores",
      "Colaborar com outro Núcleo Territorial",
      "Mobilizar atores do território",
    ]) expect(screen.queryByRole("heading", { name: titulo })).toBeNull();
    fireEvent.click(within(cardRealizadas as HTMLElement).getByRole("button", { name: "Registrar atividade" }));
    expect(abrirMissao).toHaveBeenCalledWith("tra-articulacoes-realizadas", false);
  });
});

describe("missões do movimento Traduzir em /missoes", () => {
  it("apresenta somente oportunidades e lacunas com os pontos oficiais e abre o formulário associado", () => {
    abrirMissao.mockClear();
    render(<MissoesTerritorio />);

    const oportunidades = screen.getByRole("heading", { name: "Mapeamento de Oportunidades" }).closest("article");
    const lacunas = screen.getByRole("heading", { name: "Mapeamento de Lacunas" }).closest("article");
    const ambiente = screen.getByRole("heading", { name: "Mapeamento de ambientes" }).closest("article");
    const articulacoes = screen.getByRole("heading", { name: "Articulações Realizadas" }).closest("article");

    expect(oportunidades).toBeTruthy();
    expect(lacunas).toBeTruthy();
    const xpOportunidades = within(oportunidades as HTMLElement).getByText("+50 XP");
    const xpLacunas = within(lacunas as HTMLElement).getByText("+40 XP");
    const xpReferencia = within(ambiente as HTMLElement).getByText("+50 XP");
    const informativoReferencia = within(ambiente as HTMLElement).getByText("Cada cadastro realizado gera 50 XP após validação da Coordenação.");
    const informativoOportunidades = within(oportunidades as HTMLElement).getByText("Cada cadastro realizado gera 50 XP após validação da Coordenação.");
    const informativoLacunas = within(lacunas as HTMLElement).getByText("Cada cadastro realizado gera 40 XP após validação da Coordenação.");
    expect(xpOportunidades.className).toBe(xpReferencia.className);
    expect(xpLacunas.className).toBe(xpOportunidades.className);
    expect(informativoOportunidades.className).toBe(informativoReferencia.className);
    expect(informativoLacunas.className).toBe(informativoReferencia.className);
    expect((oportunidades as HTMLElement).querySelector("[class*='border-t border-border/50']")).toBeNull();
    expect((lacunas as HTMLElement).querySelector("[class*='border-t border-border/50']")).toBeNull();
    for (const [card, informativoEsperado] of [
      [oportunidades, "Cada cadastro realizado gera 50 XP após validação da Coordenação."],
      [lacunas, "Cada cadastro realizado gera 40 XP após validação da Coordenação."],
    ] as const) {
      const cardElemento = card as HTMLElement;
      const cardReferencia = articulacoes as HTMLElement;
      const titulo = within(cardElemento).getByRole("heading");
      const tituloReferencia = within(cardReferencia).getByRole("heading");
      const descricao = cardElemento.querySelector("div.col-span-2.row-start-2 p");
      const descricaoReferencia = cardReferencia.querySelector("div.col-span-2.row-start-2 p");
      const informativo = within(cardElemento).getByText(informativoEsperado);
      const botao = within(cardElemento).getByRole("button");
      const botaoReferencia = within(cardReferencia).getByRole("button");
      const iconeBotao = botao.querySelector("svg");

      expect(cardElemento.className).toBe(cardReferencia.className);
      expect(cardElemento.firstElementChild?.className).toBe(cardReferencia.firstElementChild?.className);
      expect(titulo.className).toBe(tituloReferencia.className);
      expect(titulo.parentElement?.className).toBe(tituloReferencia.parentElement?.className);
      expect(descricao?.className).toBe(descricaoReferencia?.className);
      expect(descricao?.parentElement?.className).toBe(descricaoReferencia?.parentElement?.className);
      expect(informativo.className).toBe(informativoReferencia.className);
      expect(botao.className).toBe(botaoReferencia.className);
      expect(botao.parentElement?.className).toBe(botaoReferencia.parentElement?.className);
      expect(iconeBotao).toBeTruthy();
      expect(botao.firstElementChild).toBe(iconeBotao);
      expect(iconeBotao?.classList.contains("mr-2")).toBe(true);
      expect(iconeBotao?.classList.contains("h-4")).toBe(true);
      expect(iconeBotao?.classList.contains("w-4")).toBe(true);
      expect(iconeBotao?.getAttribute("stroke-width")).toBe("2.5");
      expect(iconeBotao?.getAttribute("aria-hidden")).toBe("true");
      expect(within(cardElemento).getByText("Não iniciada").className).toBe(within(cardReferencia).getByText("Não iniciada").className);
    }
    expect((oportunidades as HTMLElement).parentElement?.className).toContain("auto-rows-fr");

    for (const titulo of ["Atualizar atlas de vocações", "Realizar oficina ou encontro", "Registrar resultado de uma articulação"]) {
      expect(screen.queryByRole("heading", { name: titulo })).toBeNull();
    }

    fireEvent.click(within(oportunidades as HTMLElement).getByRole("button", { name: "Mapear oportunidade" }));
    fireEvent.click(within(lacunas as HTMLElement).getByRole("button", { name: "Mapear lacuna" }));

    expect(abrirMissao.mock.calls).toEqual([
      ["des-mapeamento-oportunidades", false],
      ["des-mapeamento-lacunas", false],
    ]);
  });
});

describe("cabeçalho do movimento Articular", () => {
  it("usa a tipografia e dimensões do título de Reconhecer e mantém o ícone roxo ampliado", () => {
    render(<MissoesTerritorio />);
    const reconhecer = screen.getByRole("heading", { name: "Reconhecer" });
    const ouvir = screen.getByRole("heading", { name: "Ouvir" });
    const articular = screen.getByRole("heading", { name: "Articular" });

    expect(articular.className).toBe(reconhecer.className);
    expect(articular.className).toBe(ouvir.className);
    expect(articular.querySelector("svg")?.getAttribute("class")).toContain("h-6 w-6 text-conectar");
    expect(articular.parentElement?.nextElementSibling?.textContent).toBe(
      "Conectar pessoas, instituições e iniciativas para construir soluções colaborativas.",
    );
    expect(articular.parentElement?.nextElementSibling?.getAttribute("class")).toBe(
      "mb-3 text-sm leading-relaxed text-muted-foreground",
    );
  });
});

describe("cabeçalho do movimento Traduzir", () => {
  it("compartilha tipografia, dimensões e alinhamento com os outros movimentos e preserva a cor do ícone", () => {
    render(<MissoesTerritorio />);
    const reconhecer = screen.getByRole("heading", { name: "Reconhecer" });
    const ouvir = screen.getByRole("heading", { name: "Ouvir" });
    const articular = screen.getByRole("heading", { name: "Articular" });
    const traduzir = screen.getByRole("heading", { name: "Traduzir" });

    expect(traduzir.textContent).toBe("Traduzir");
    expect(traduzir.className).toBe(reconhecer.className);
    expect(traduzir.className).toBe(ouvir.className);
    expect(traduzir.className).toBe(articular.className);
    expect(traduzir.querySelector("svg")?.getAttribute("class")).toContain("h-6 w-6 text-transformar");
    expect(traduzir.parentElement?.nextElementSibling?.textContent).toBe(
      "Transformar informações e experiências em conhecimento, análises e resultados.",
    );
    expect(traduzir.parentElement?.nextElementSibling?.getAttribute("class")).toBe(
      "mb-3 text-sm leading-relaxed text-muted-foreground",
    );
  });
});
