import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc } }));
vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, params, search, children, className }: { to: string; params?: { nucleoId: string }; search?: { aba?: string }; children: ReactNode; className?: string }) => (
    <a href={`${to.replace("$nucleoId", params?.nucleoId ?? "")}${search?.aba ? `?aba=${search.aba}` : ""}`} className={className}>{children}</a>
  ),
}));

import { ResultadosDoNucleo, ResultadosDosNucleos } from "./ResultadosNucleos";

const linhasCariacica = [
  { nucleo_id: "cariacica", tipo: "ouvir", instrumento: "gestores_publicos", total: 1 },
  { nucleo_id: "cariacica", tipo: "ouvir", instrumento: "setor_produtivo", total: 0 },
  { nucleo_id: "cariacica", tipo: "ouvir", instrumento: "instituicoes_pesquisa_inovacao", total: 0 },
  { nucleo_id: "cariacica", tipo: "ouvir", instrumento: "inovadores", total: 0 },
  ...["ambientes", "suporte", "oportunidades", "lacunas", "articulacoes"].map((tipo) => ({ nucleo_id: "cariacica", tipo, instrumento: null, total: 0 })),
];

function renderizar(ui: ReactNode) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { gcTime: 0 } } });
  return render(<QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>);
}

const textoDe = (elemento: Element | null) => elemento?.textContent?.replace(/\s+/g, " ").trim() ?? "";

let consoleError: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  rpc.mockReset();
  consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  cleanup();
  consoleError.mockRestore();
});

describe("Resultados do Núcleo (aba do Perfil Territorial)", () => {
  it("mostra carregando e depois Cariacica com 1 escuta em Gestores Públicos e os demais tipos com 0", async () => {
    let resolver: (valor: { data: unknown; error: null }) => void = () => {};
    rpc.mockReturnValue(new Promise((r) => { resolver = r; }));
    const { container } = renderizar(<ResultadosDoNucleo nucleoId="cariacica" />);

    expect(screen.getByRole("status").textContent).toContain("Carregando resultados");
    expect(rpc).toHaveBeenCalledWith("resumo_resultados_nucleos");
    resolver({ data: linhasCariacica, error: null });

    await screen.findByTestId("total-aprovados-nucleo");
    expect(screen.getByTestId("total-aprovados-nucleo").textContent).toBe("1");
    expect(screen.getByText("Registros aprovados pela Coordenação. Atualizado a cada acesso.")).toBeTruthy();

    const grupos = [...container.querySelectorAll("section[data-grupo-resultado]")];
    expect(grupos.map((g) => g.querySelector("h3")?.textContent)).toEqual(["R — Reconhecer", "O — Ouvir", "T — Traduzir", "A — Articular"]);
    const totalDoGrupo = (id: string) => textoDe(container.querySelector(`[data-grupo-resultado="${id}"] [data-total-grupo]`));
    expect(`O — Ouvir: ${totalDoGrupo("ouvir")}`).toBe("O — Ouvir: 1 aprovado");
    expect(totalDoGrupo("reconhecer")).toBe("0 aprovados");
    expect(totalDoGrupo("traduzir")).toBe("0 aprovados");
    expect(totalDoGrupo("articular")).toBe("0 aprovados");

    const grupoOuvir = container.querySelector('[data-grupo-resultado="ouvir"]')!;
    expect(grupoOuvir.getAttribute("aria-labelledby")).toBe(grupoOuvir.querySelector("h3")?.id);
    expect(screen.getByRole("region", { name: "O — Ouvir" })).toBe(grupoOuvir);
    expect(textoDe(container.querySelector('[data-instrumento="gestores_publicos"]'))).toBe("Gestores Públicos1");
    expect(textoDe(container.querySelector('[data-instrumento="setor_produtivo"]'))).toBe("Setor Produtivo0");
    expect(textoDe(container.querySelector('[data-instrumento="instituicoes_pesquisa_inovacao"]'))).toBe("Instituições de Pesquisa e Inovação0");
    expect(textoDe(container.querySelector('[data-instrumento="inovadores"]'))).toBe("Inovadores0");

    for (const [grupo, tipo, rotulo] of [
      ["reconhecer", "ambientes", "Ambientes de inovação"],
      ["reconhecer", "suporte", "Mapeamento de suporte"],
      ["traduzir", "oportunidades", "Oportunidades"],
      ["traduzir", "lacunas", "Lacunas"],
      ["articular", "articulacoes", "Articulações realizadas"],
    ]) {
      expect(textoDe(container.querySelector(`[data-grupo-resultado="${grupo}"] [data-tipo-resultado="${tipo}"]`))).toBe(`${rotulo}0`);
    }
    expect(container.querySelector('[data-grupo-resultado="outros"]')).toBeNull();
    expect(screen.queryByText("Em definição", { selector: "section[data-grupo-resultado] p" })).toBeNull();
    expect(screen.queryByText(/Dados ainda não disponíveis/)).toBeNull();
  });

  it("Ouvir lista os 4 instrumentos como linhas planas, iguais às dos outros cartões, e soma o total do cartão", async () => {
    rpc.mockResolvedValue({
      data: [
        { nucleo_id: "cariacica", tipo: "ouvir", instrumento: "gestores_publicos", total: 2 },
        { nucleo_id: "cariacica", tipo: "ouvir", instrumento: "setor_produtivo", total: 1 },
        { nucleo_id: "cariacica", tipo: "ouvir", instrumento: "instituicoes_pesquisa_inovacao", total: 0 },
        { nucleo_id: "cariacica", tipo: "ouvir", instrumento: "inovadores", total: 4 },
        { nucleo_id: "cariacica", tipo: "suporte", instrumento: null, total: 3 },
      ],
      error: null,
    });
    const { container } = renderizar(<ResultadosDoNucleo nucleoId="cariacica" />);
    const ouvir = await screen.findByRole("region", { name: "O — Ouvir" });
    const lista = within(ouvir).getByRole("list", { name: "Registros de Ouvir" });
    const linhas = within(lista).getAllByRole("listitem");
    expect(linhas.map(textoDe)).toEqual([
      "Gestores Públicos2",
      "Setor Produtivo1",
      "Instituições de Pesquisa e Inovação0",
      "Inovadores4",
    ]);
    expect(linhas.every((linha) => linha.hasAttribute("data-instrumento") && linha.parentElement === lista)).toBe(true);
    const soma = linhas.reduce((total, linha) => total + Number(linha.lastElementChild?.textContent), 0);
    expect(soma).toBe(7);
    expect(textoDe(ouvir.querySelector("[data-total-grupo]"))).toBe(`${soma} aprovados`);

    expect(ouvir.textContent).not.toContain("Escutas realizadas");
    expect(ouvir.querySelector("dl, [class*='border-l']")).toBeNull();
    expect(screen.queryByLabelText("Escutas por instrumento")).toBeNull();

    const classesLinha = (linha: Element) => linha.className;
    const linhaR = container.querySelector('[data-grupo-resultado="reconhecer"] [data-tipo-resultado="suporte"]')!;
    for (const linha of container.querySelectorAll("[data-linha-resultado]")) {
      expect(linha.tagName).toBe("LI");
      expect(classesLinha(linha)).toBe(classesLinha(linhaR));
      expect(linha.firstElementChild?.className).toBe(linhaR.firstElementChild?.className);
      expect(linha.lastElementChild?.className).toBe(linhaR.lastElementChild?.className);
    }
    expect(container.querySelectorAll("[data-linha-resultado]")).toHaveLength(9);
    expect(textoDe(linhaR)).toBe("Mapeamento de suporte3");
  });

  it("não mostra mais os cartões Atores e Iniciativas nem o texto de indicador em definição", async () => {
    rpc.mockResolvedValue({ data: linhasCariacica, error: null });
    const { container } = renderizar(<ResultadosDoNucleo nucleoId="cariacica" />);
    await screen.findByTestId("total-aprovados-nucleo");
    expect(screen.queryByRole("list", { name: "Indicadores em definição" })).toBeNull();
    expect(container.textContent).not.toMatch(/Atores|Iniciativas|Indicador ainda não definido pela Coordenação|Em definição/);
  });

  it("quando a função não existe, mostra aviso discreto sem quebrar e permite tentar novamente", async () => {
    rpc.mockResolvedValueOnce({ data: null, error: { code: "PGRST202", message: "Could not find the function public.resumo_resultados_nucleos" } });
    renderizar(<ResultadosDoNucleo nucleoId="cariacica" />);

    const aviso = await screen.findByRole("alert");
    expect(aviso.textContent).toContain("Resultados indisponíveis no momento. Tente novamente.");
    expect(screen.getByRole("heading", { name: "Resultados do Núcleo" })).toBeTruthy();
    expect(rpc).toHaveBeenCalledTimes(1);
    expect(consoleError).not.toHaveBeenCalled();

    rpc.mockResolvedValueOnce({ data: linhasCariacica, error: null });
    fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));
    await waitFor(() => expect(screen.getByTestId("total-aprovados-nucleo").textContent).toBe("1"));
    expect(screen.queryByRole("alert")).toBeNull();
    expect(rpc).toHaveBeenCalledTimes(2);
  });

  it("mostra zeros quando a resposta não traz o Núcleo", async () => {
    rpc.mockResolvedValue({ data: [], error: null });
    const { container } = renderizar(<ResultadosDoNucleo nucleoId="caparao" />);
    await screen.findByTestId("total-aprovados-nucleo");
    expect(screen.getByTestId("total-aprovados-nucleo").textContent).toBe("0");
    expect(textoDe(container.querySelector('[data-tipo-resultado="lacunas"]'))).toBe("Lacunas0");
  });
});

const GRADE_RESPONSIVA = ["grid-cols-1", "min-[480px]:grid-cols-2", "lg:grid-cols-3"];
const classes = (elemento: Element | null) => (elemento?.getAttribute("class") ?? "").split(/\s+/);

describe("Responsividade dos resultados", () => {
  it("cartões do Núcleo: 1 coluna até 479px, 2 de 480px a 1023px e 3 a partir de 1024px, sem estouro dos números", async () => {
    rpc.mockResolvedValue({ data: linhasCariacica, error: null });
    const { container } = renderizar(<ResultadosDoNucleo nucleoId="cariacica" />);
    const grade = await screen.findByRole("group", { name: "Totais por letra da ROTA" });
    expect(classes(grade)).toEqual(expect.arrayContaining(["grid", ...GRADE_RESPONSIVA]));
    expect(classes(grade).some((c) => c.startsWith("sm:grid-cols") || c.startsWith("xl:grid-cols"))).toBe(false);

    for (const secao of grade.querySelectorAll("section[data-grupo-resultado]")) {
      expect(classes(secao)).toContain("min-w-0");
      expect(classes(secao.querySelector("h3"))).toEqual(expect.arrayContaining(["min-w-0", "break-words"]));
      expect(secao.querySelector("h3 svg")?.getAttribute("aria-hidden")).toBe("true");
    }
    for (const numero of [screen.getByTestId("total-aprovados-nucleo"), ...container.querySelectorAll("[data-total-grupo] .font-brand-condensed")]) {
      expect(classes(numero)).toEqual(expect.arrayContaining(["tabular-nums", "break-all"]));
    }
    // Rótulos longos ("Instituições de Pesquisa e Inovação") quebram; o número fica alinhado à primeira linha.
    for (const linha of container.querySelectorAll("[data-linha-resultado]")) {
      expect(classes(linha)).toEqual(expect.arrayContaining(["flex", "min-w-0", "items-baseline", "justify-between"]));
      expect(classes(linha.firstElementChild)).toEqual(expect.arrayContaining(["min-w-0", "break-words"]));
      expect(classes(linha.lastElementChild)).toEqual(expect.arrayContaining(["shrink-0", "tabular-nums"]));
    }
    expect(container.querySelector('[class*="overflow-x"]')).toBeNull();
  });

  it("lista do mapa usa a mesma grade responsiva e resumos em linhas que quebram com segurança", async () => {
    rpc.mockResolvedValue({ data: linhasCariacica, error: null });
    const { container } = renderizar(<ResultadosDosNucleos />);
    const lista = await screen.findByRole("list", { name: "Núcleos em ordem alfabética" });
    expect(classes(lista)).toEqual(expect.arrayContaining(["grid", ...GRADE_RESPONSIVA]));
    for (const rotulo of container.querySelectorAll("[data-resumo] > span:first-child")) {
      expect(classes(rotulo)).toEqual(expect.arrayContaining(["min-w-0", "break-words"]));
    }
    expect(container.querySelector('[class*="overflow-x"]')).toBeNull();
  });
});

describe("Resultados dos Núcleos (lista do mapa)", () => {
  it("lista os 14 Núcleos em ordem alfabética, com links para o perfil e sem classificação", async () => {
    rpc.mockResolvedValue({
      data: [
        ...linhasCariacica,
        { nucleo_id: "vitoria", tipo: "ambientes", instrumento: null, total: 7 },
        { nucleo_id: "vitoria", tipo: "suporte", instrumento: null, total: 2 },
        { nucleo_id: "vitoria", tipo: "lacunas", instrumento: null, total: 3 },
      ],
      error: null,
    });
    const { container } = renderizar(<ResultadosDosNucleos />);
    expect(screen.getByRole("heading", { name: "Resultados dos Núcleos" })).toBeTruthy();
    const lista = await screen.findByRole("list", { name: "Núcleos em ordem alfabética" });
    const itens = within(lista).getAllByRole("listitem");
    expect(itens).toHaveLength(14);

    const nomes = itens.map((item) => item.querySelector("a > span > span")?.textContent ?? "");
    expect(nomes).toEqual([...nomes].sort((a, b) => a.localeCompare(b, "pt-BR")));
    expect(nomes[0]).toBe("Núcleo Caparaó");
    expect(nomes.at(-1)).toBe("Núcleo Vitória");

    const vitoria = container.querySelector('[data-nucleo-resultado="vitoria"]')!;
    expect(vitoria.querySelector("a")?.getAttribute("href")).toBe("/territorio/vitoria?aba=resultados");
    expect(textoDe(vitoria)).toContain("12 aprovados");
    expect([...vitoria.querySelectorAll("[data-resumo]")].map(textoDe)).toEqual([
      "R — Reconhecer9",
      "O — Ouvir0",
      "T — Traduzir3",
      "A — Articular0",
    ]);
    const cariacica = container.querySelector('[data-nucleo-resultado="cariacica"]')!;
    expect(textoDe(cariacica)).toContain("1 aprovado");
    expect(textoDe(cariacica.querySelector('[data-resumo="ouvir"]'))).toBe("O — Ouvir1");
    expect(textoDe(vitoria)).not.toMatch(/Escutas|Ambientes e Suporte|Oportunidades, Lacunas/);

    expect(container.textContent).not.toMatch(/ranking|1º|primeiro lugar|melhor/i);
    expect(container.querySelector('a[href="#"]')).toBeNull();
  });

  it("mostra o aviso de indisponibilidade na lista quando a consulta falha", async () => {
    rpc.mockResolvedValue({ data: null, error: { code: "42501", message: "permission denied" } });
    renderizar(<ResultadosDosNucleos />);
    expect(screen.getByRole("status").textContent).toContain("Carregando resultados");
    expect((await screen.findByRole("alert")).textContent).toContain("Resultados indisponíveis no momento. Tente novamente.");
    expect(screen.getByRole("button", { name: "Tentar novamente" })).toBeTruthy();
    expect(consoleError).not.toHaveBeenCalled();
  });
});
