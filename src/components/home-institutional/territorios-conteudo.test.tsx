import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { nucleos } from "./nucleos";
import { TerritoriosSection } from "./TerritoriosSection";
import {
  criarFichaPendente,
  experienciaTerritorialPronta,
  gerarAssinaturaConteudo,
  obterConteudoValidado,
  territoriosConteudo,
  urlReferenciaPublica,
} from "./territorios-conteudo";
import type {
  AprovacaoFicha,
  ComposicaoMunicipal,
  FichaTerritorial,
  FonteTerritorial,
  InformacaoTerritorial,
} from "./territorios-conteudo";

beforeEach(() => {
  if (typeof window.matchMedia === "function") return;
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    value: (media: string) => ({
      matches: false,
      media,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }),
  });
});

// All content/approvals below are synthetic test fixtures, never application data.
const fontesTeste: FonteTerritorial[] = [
  { titulo: "FONTE DE TESTE", referencia: "Documento sintético exclusivo dos testes" },
];
const validacaoTeste = {
  status: "validado" as const,
  responsavel: "INSTÂNCIA DE TESTE",
  data: "2026-10-22",
};

function informacao<T>(valor: T): InformacaoTerritorial<T> {
  return { valor, fontes: structuredClone(fontesTeste), validacao: { ...validacaoTeste } };
}
function iniciativa() {
  return informacao({
    titulo: "INICIATIVA DE TESTE",
    resumo: "Resumo sintético exclusivo dos testes.",
  });
}
function composicao(): ComposicaoMunicipal {
  return {
    municipios: [informacao("MUNICÍPIO DE TESTE A"), informacao("MUNICÍPIO DE TESTE B")],
    abrangencia: "completa",
    fontes: structuredClone(fontesTeste),
    validacaoConjunto: { ...validacaoTeste },
  };
}
function fichaMinima(): FichaTerritorial {
  return {
    ...criarFichaPendente(),
    sinteseTerritorial: informacao("SÍNTESE SINTÉTICA EXCLUSIVA DOS TESTES"),
  };
}
function registroFicha(assinaturaConteudo: string, revisaoAprovada = 1): AprovacaoFicha {
  return {
    status: "aprovada",
    assinaturaConteudo,
    revisaoAprovada,
    responsavel: "INSTÂNCIA DE TESTE",
    data: "2026-10-22",
    fontes: structuredClone(fontesTeste),
  };
}
function aprovarFixture(id: string, ficha: FichaTerritorial) {
  const assinatura = gerarAssinaturaConteudo(id, ficha);
  if (!assinatura) throw new Error("Fixture sem síntese válida");
  ficha.aprovacaoFicha = registroFicha(assinatura, ficha.revisao);
  return ficha;
}
function cadastroAprovado() {
  return Object.fromEntries(nucleos.map(({ id }) => [id, aprovarFixture(id, fichaMinima())]));
}

const original = structuredClone(territoriosConteudo);
afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  for (const { id } of nucleos) territoriosConteudo[id] = structuredClone(original[id]!);
});

describe("Minimum territorial record and institutional approval", () => {
  it("keeps all 14 real records empty and pending", () => {
    expect(Object.keys(territoriosConteudo)).toEqual(nucleos.map(({ id }) => id));
    for (const { id } of nucleos) {
      expect(territoriosConteudo[id]).toEqual(criarFichaPendente());
      expect(obterConteudoValidado(id)).toBeNull();
    }
    expect(experienciaTerritorialPronta()).toBe(false);
  });

  it("does not release a record with an isolated municipality, even with a complete approved set", () => {
    const ficha = criarFichaPendente();
    ficha.composicaoMunicipal = { ...composicao(), municipios: [informacao("MUNICÍPIO DE TESTE")] };
    ficha.aprovacaoFicha = registroFicha("Assinatura sem síntese");
    expect(gerarAssinaturaConteudo("serra", ficha)).toBeNull();
    expect(obterConteudoValidado("serra", { serra: ficha })).toBeNull();
  });

  it("does not release a record with only an approved initiative", () => {
    const ficha = {
      ...criarFichaPendente(),
      iniciativas: [iniciativa()],
      aprovacaoFicha: registroFicha("Sem síntese"),
    };
    expect(gerarAssinaturaConteudo("serra", ficha)).toBeNull();
    expect(obterConteudoValidado("serra", { serra: ficha })).toBeNull();
  });

  it("does not release a validated synthesis without explicit record approval", () => {
    const ficha = fichaMinima();
    expect(gerarAssinaturaConteudo("serra", ficha)).not.toBeNull();
    expect(ficha.aprovacaoFicha.status).toBe("pendente");
    expect(obterConteudoValidado("serra", { serra: ficha })).toBeNull();
  });

  it.each(["pending", "blank", "no-source", "no-approver", "bad-date"])(
    "rejects an invalid synthesis: %s",
    (failure) => {
      const ficha = aprovarFixture("serra", fichaMinima());
      const sintese = ficha.sinteseTerritorial!;
      if (failure === "pending") sintese.validacao = { status: "pendente" };
      if (failure === "blank") sintese.valor = " ";
      if (failure === "no-source") sintese.fontes = [];
      if (failure === "no-approver") sintese.validacao = { ...validacaoTeste, responsavel: " " };
      if (failure === "bad-date") sintese.validacao = { ...validacaoTeste, data: "2026-02-30" };
      expect(obterConteudoValidado("serra", { serra: ficha })).toBeNull();
    },
  );

  it.each(["no-source", "no-approver", "bad-date", "bad-signature", "wrong-revision"])(
    "requires complete explicit record approval: %s",
    (failure) => {
      const ficha = aprovarFixture("serra", fichaMinima());
      if (ficha.aprovacaoFicha.status !== "aprovada") throw new Error("Fixture inválida");
      if (failure === "no-source") ficha.aprovacaoFicha.fontes = [];
      if (failure === "no-approver") ficha.aprovacaoFicha.responsavel = " ";
      if (failure === "bad-date") ficha.aprovacaoFicha.data = "2026-02-30";
      if (failure === "bad-signature")
        ficha.aprovacaoFicha.assinaturaConteudo = "Assinatura alterada";
      if (failure === "wrong-revision") ficha.aprovacaoFicha.revisaoAprovada = 2;
      expect(obterConteudoValidado("serra", { serra: ficha })).toBeNull();
    },
  );

  it("releases an explicitly approved synthesis without optional municipalities or initiatives", () => {
    const ficha = aprovarFixture("serra", fichaMinima());
    expect(obterConteudoValidado("serra", { serra: ficha })).toEqual({
      sinteseTerritorial: ficha.sinteseTerritorial,
      composicaoMunicipal: null,
      iniciativas: [],
    });
  });
});

describe("Complete municipal composition and complementary initiatives", () => {
  it.each(["partial", "pending-set", "pending-member", "missing-source", "duplicate"])(
    "hides the entire municipal set when invalid: %s",
    (failure) => {
      const ficha = fichaMinima();
      const conjunto = composicao();
      if (failure === "partial") conjunto.abrangencia = "parcial";
      if (failure === "pending-set") conjunto.validacaoConjunto = { status: "pendente" };
      if (failure === "pending-member") conjunto.municipios[1]!.validacao = { status: "pendente" };
      if (failure === "missing-source") conjunto.fontes = [];
      if (failure === "duplicate") conjunto.municipios[1]!.valor = conjunto.municipios[0]!.valor;
      ficha.composicaoMunicipal = conjunto;
      aprovarFixture("serra", ficha);
      const published = obterConteudoValidado("serra", { serra: ficha });
      expect(published).not.toBeNull();
      expect(published!.composicaoMunicipal).toBeNull();
    },
  );

  it("shows municipalities only with complete set and individual approvals", () => {
    const ficha = fichaMinima();
    ficha.composicaoMunicipal = composicao();
    aprovarFixture("serra", ficha);
    expect(obterConteudoValidado("serra", { serra: ficha })!.composicaoMunicipal).toEqual(
      ficha.composicaoMunicipal,
    );
  });

  it("hides pending or undocumented initiatives and their sources", () => {
    const ficha = fichaMinima();
    const pending = iniciativa();
    pending.validacao = { status: "pendente" };
    const withoutSource = iniciativa();
    withoutSource.fontes = [];
    ficha.iniciativas = [pending, withoutSource, iniciativa()];
    aprovarFixture("serra", ficha);
    expect(obterConteudoValidado("serra", { serra: ficha })!.iniciativas).toEqual([
      ficha.iniciativas[2],
    ]);
  });
});

describe("Approved edition integrity", () => {
  it.each([
    "synthesis",
    "source",
    "item-approval",
    "municipalities",
    "set-source",
    "initiative",
    "revision",
  ])("invalidates approval after a published change: %s", (change) => {
    const ficha = fichaMinima();
    ficha.composicaoMunicipal = composicao();
    ficha.iniciativas = [iniciativa()];
    aprovarFixture("serra", ficha);
    if (change === "synthesis") ficha.sinteseTerritorial!.valor += " Alteração de teste";
    if (change === "source") ficha.sinteseTerritorial!.fontes[0]!.referencia += " Alteração";
    if (change === "item-approval")
      ficha.sinteseTerritorial!.validacao = {
        ...validacaoTeste,
        responsavel: "OUTRA INSTÂNCIA DE TESTE",
      };
    if (change === "municipalities") ficha.composicaoMunicipal.municipios[0]!.valor += " Alteração";
    if (change === "set-source") ficha.composicaoMunicipal.fontes[0]!.referencia += " Alteração";
    if (change === "initiative") ficha.iniciativas[0]!.valor.resumo += " Alteração";
    if (change === "revision") ficha.revisao++;
    expect(obterConteudoValidado("serra", { serra: ficha })).toBeNull();
  });

  it("does not reuse an approval for another nucleus", () => {
    const ficha = aprovarFixture("serra", fichaMinima());
    expect(obterConteudoValidado("caparao", { caparao: ficha })).toBeNull();
    expect(gerarAssinaturaConteudo("id-desconhecido", ficha)).toBeNull();
  });

  it("keeps the approved edition unchanged when adding or editing drafts and pending initiatives", () => {
    const ficha = aprovarFixture("serra", fichaMinima());
    const before = obterConteudoValidado("serra", { serra: ficha });
    const signature = gerarAssinaturaConteudo("serra", ficha);
    ficha.rascunhos.sinteses.push(informacao("RASCUNHO DE TESTE"));
    ficha.rascunhos.composicoesMunicipais.push(composicao());
    ficha.rascunhos.iniciativas.push(iniciativa());
    const pending = iniciativa();
    pending.validacao = { status: "pendente" };
    ficha.iniciativas.push(pending);
    pending.valor.resumo = "RASCUNHO MODIFICADO DE TESTE";
    expect(gerarAssinaturaConteudo("serra", ficha)).toBe(signature);
    expect(obterConteudoValidado("serra", { serra: ficha })).toEqual(before);
  });

  it("requires a new record approval when a pending initiative becomes publishable", () => {
    const ficha = fichaMinima();
    const pending = iniciativa();
    pending.validacao = { status: "pendente" };
    ficha.iniciativas = [pending];
    aprovarFixture("serra", ficha);
    pending.validacao = { ...validacaoTeste };
    expect(obterConteudoValidado("serra", { serra: ficha })).toBeNull();
    ficha.revisao++;
    aprovarFixture("serra", ficha);
    expect(obterConteudoValidado("serra", { serra: ficha })!.iniciativas).toHaveLength(1);
  });

  it("is deterministic regardless of property insertion order", () => {
    const ficha = fichaMinima();
    const first = gerarAssinaturaConteudo("serra", ficha);
    const item = ficha.sinteseTerritorial!;
    ficha.sinteseTerritorial = {
      validacao: { ...validacaoTeste },
      fontes: [{ referencia: fontesTeste[0]!.referencia, titulo: fontesTeste[0]!.titulo }],
      valor: item.valor,
    };
    expect(gerarAssinaturaConteudo("serra", ficha)).toBe(first);
  });
});

describe("Collective publication gate", () => {
  it("blocks thirteen approved records and one pending, then releases all fourteen approved records", () => {
    const cadastro = cadastroAprovado();
    cadastro["serra"]!.aprovacaoFicha = { status: "pendente" };
    expect(experienciaTerritorialPronta(cadastro)).toBe(false);
    aprovarFixture("serra", cadastro["serra"]!);
    expect(experienciaTerritorialPronta(cadastro)).toBe(true);
    cadastro["serra"]!.sinteseTerritorial!.valor += " Alteração após aprovação";
    expect(experienciaTerritorialPronta(cadastro)).toBe(false);
  });
});

async function renderTerritorios() {
  const rootRoute = createRootRoute({
    component: () => <TerritoriosSection sectionRef={null} />,
  });
  const router = createRouter({
    routeTree: rootRoute,
    history: createMemoryHistory({ initialEntries: ["/"] }),
  });
  await router.load();
  return render(<RouterProvider router={router} />);
}

function closeModal() {
  fireEvent.click(screen.getByRole("button", { name: "Fechar detalhes do núcleo" }));
  expect(screen.queryByRole("dialog")).toBeNull();
}

function selectTab(name: string) {
  const tab = screen.getByRole("tab", { name });
  fireEvent.mouseDown(tab, { button: 0, ctrlKey: false });
  expect(tab.getAttribute("aria-selected")).toBe("true");
}

describe("Territórios modal and accessibility", () => {
  it("opens from map keyboard controls and synchronizes the index", async () => {
    const { container } = await renderTerritorios();
    await waitFor(() => expect(container.querySelectorAll("[data-area-nucleo]")).toHaveLength(14), { timeout: 15000 });
    for (const [name, key] of [
      ["Serra e Fundão", "Enter"],
      ["Caparaó", " "],
    ] as const) {
      fireEvent.keyDown(screen.getByRole("button", { name: `Núcleo ${name}` }), { key });
      expect(screen.getByRole("dialog", { name })).toBeTruthy();
      closeModal();
      expect(screen.getByRole("button", { name: `Núcleo ${name}` }).getAttribute("aria-pressed")).toBe("true");
    }
  });

  it.each(nucleos)(
    "opens $nome and preserves its identity across all three tabs",
    async (nucleo) => {
      await renderTerritorios();
      expect(
        screen.getByRole("list", { name: "Índice dos núcleos territoriais" }).children,
      ).toHaveLength(14);
      fireEvent.click(screen.getByRole("button", { name: nucleo.nome }));
      const dialog = screen.getByRole("dialog", { name: nucleo.nome });
      expect(within(dialog).getByText(nucleo.destaque!)).toBeTruthy();
      const descriptionId = dialog.getAttribute("aria-describedby");
      expect(descriptionId).toBeTruthy();
      expect(document.getElementById(descriptionId!)?.textContent).toBe(nucleo.destaque);
      expect(within(dialog).getAllByRole("tab")).toHaveLength(3);
      expect(
        screen
          .getByText("Fonte: Diagnóstico territorial — Caminhos da Inovação / IJSN")
          .getAttribute("title"),
      ).toBe(nucleo.fonteTerritorial);
      for (const name of ["Vocações", "Potencialidades", "Municípios"]) {
        selectTab(name);
        expect(within(dialog).getByText(nucleo.destaque!)).toBeTruthy();
        expect(within(dialog).getByRole("tabpanel")).toBeTruthy();
        const items =
          name === "Vocações"
            ? nucleo.vocoes
            : name === "Potencialidades"
              ? nucleo.potencialidades
              : nucleo.municipios;
        const panel = within(within(dialog).getByRole("tabpanel"));
        expect(panel.getAllByRole("listitem")).toHaveLength(items!.length);
        for (const text of items!) expect(panel.getByText(text)).toBeTruthy();
      }
      for (const municipio of nucleo.municipios ?? []) {
        expect(within(within(dialog).getByRole("tabpanel")).getByText(municipio)).toBeTruthy();
      }
      closeModal();
    },
  );

  it("opens the selected nucleus from a territory polygon", async () => {
    const originalMatchMedia = window.matchMedia;
    vi.spyOn(window, "matchMedia").mockImplementation((query) => ({
      ...originalMatchMedia(query),
      matches: true,
    }));
    const { container } = await renderTerritorios();
    await waitFor(() => expect(container.querySelectorAll("[data-area-nucleo]")).toHaveLength(14), { timeout: 15000 });
    fireEvent.click(container.querySelector('[data-area-nucleo="serra"]')!);
    expect(screen.getByRole("dialog", { name: "Serra e Fundão" })).toBeTruthy();
    expect(screen.getByText(nucleos.find(({ id }) => id === "serra")!.destaque!)).toBeTruthy();
  });

  it("preserves registered tab content when switching nuclei", async () => {
    await renderTerritorios();
    const nucleo = nucleos.find(({ id }) => id === "centro-sul")!;
    fireEvent.click(screen.getByRole("button", { name: nucleo.nome }));
    selectTab("Vocações");
    for (const text of nucleo.vocoes ?? []) expect(screen.getByText(text)).toBeTruthy();
    selectTab("Potencialidades");
    for (const text of nucleo.potencialidades ?? []) expect(screen.getByText(text)).toBeTruthy();
    closeModal();
    fireEvent.click(screen.getByRole("button", { name: "Serra e Fundão" }));
    expect(
      screen.getByRole("tab", { name: "Municípios" }).getAttribute("aria-selected"),
    ).toBe("true");
    selectTab("Vocações");
    const serra = nucleos.find(({ id }) => id === "serra")!;
    for (const text of serra.vocoes!) expect(screen.getByText(text)).toBeTruthy();
    for (const text of nucleo.vocoes!) expect(screen.queryByText(text)).toBeNull();
    selectTab("Potencialidades");
    for (const text of serra.potencialidades!) expect(screen.getByText(text)).toBeTruthy();
    for (const text of nucleo.potencialidades!) expect(screen.queryByText(text)).toBeNull();
  });

  it("retains 78 distinct municipalities across the 14 nuclei", () => {
    const municipios = nucleos.flatMap(({ municipios }) => municipios ?? []);
    expect(nucleos).toHaveLength(14);
    expect(municipios).toHaveLength(78);
    expect(new Set(municipios).size).toBe(78);
  });

  it("does not create unsafe links", () => {
    expect(urlReferenciaPublica("javascript:alert(1)")).toBeUndefined();
    expect(urlReferenciaPublica("/mapa")).toBeUndefined();
    expect(urlReferenciaPublica("https://example.org/documento")).toBe(
      "https://example.org/documento",
    );
  });
});
