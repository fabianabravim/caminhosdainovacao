import { afterEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderToStaticMarkup } from "react-dom/server";
import { blocosGestoresPublicos, blocosSetorProdutivo, camposIdentificacaoComunsOuvir, camposIdentificacaoGestores, camposIdentificacaoSetorProdutivo, formasRealizacaoEntrevista, instrumentosOuvir, versaoInstrumentoGestores } from "@/data/instrumentosOuvir";
import { RelatorioEntrevistaOuvir } from "@/components/jornada/RelatorioEntrevistaOuvir";
import { FormularioGestoresPublicos } from "@/components/jornada/FormularioGestoresPublicos";
import { FormularioSetorProdutivo } from "@/components/jornada/FormularioSetorProdutivo";
import { MunicipioNucleoSelect } from "@/components/jornada/MunicipioNucleoSelect";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { municipiosDoNucleo, municipioPertenceAoNucleo } from "@/data/municipiosNucleo";
import { nucleos } from "@/data/nucleos";
import { blocosInovadores, camposIdentificacaoInovadores } from "@/data/instrumentoInovadores";
import type { EntrevistaOuvir } from "@/lib/ouvir.functions";

afterEach(cleanup);

describe("municípios vinculados aos Núcleos OUVIR", () => {
  it("usa somente a associação territorial oficial e rejeita municípios de outro Núcleo", () => {
    expect(municipiosDoNucleo("serra")).toEqual(["Fundão", "Serra"]);
    expect(municipioPertenceAoNucleo("Serra", "serra")).toBe(true);
    expect(municipioPertenceAoNucleo("Vitória", "serra")).toBe(false);
    expect(municipiosDoNucleo("nucleo-sem-cadastro")).toEqual([]);
    expect(nucleos.every(({ id }) => municipiosDoNucleo(id).length > 0)).toBe(true);
  });

  it("filtra a lista pelo Núcleo e limpa o município quando o Núcleo muda", () => {
    const onChange = vi.fn();
    const { rerender } = render(createElement(MunicipioNucleoSelect, { id: "municipio", nucleoId: "serra", value: "Serra", onChange }));
    const select = screen.getByRole("combobox", { name: "Município" }) as HTMLSelectElement;
    expect([...select.options].map(({ text }) => text)).toEqual(["Selecione o município", "Fundão", "Serra"]);
    expect(select.value).toBe("Serra");

    rerender(createElement(MunicipioNucleoSelect, { id: "municipio", nucleoId: "vitoria", value: "Serra", onChange }));
    expect(onChange).toHaveBeenCalledWith("");
    rerender(createElement(MunicipioNucleoSelect, { id: "municipio", nucleoId: "vitoria", value: "", onChange }));
    expect([...select.options].map(({ text }) => text)).toEqual(["Selecione o município", "Vitória"]);
  });

  it("exige município, informa ausência de cadastro e preserva valor histórico incompatível", () => {
    const { rerender } = render(createElement(MunicipioNucleoSelect, { id: "municipio", nucleoId: "serra", value: "", onChange: vi.fn() }));
    const select = screen.getByRole("combobox", { name: "Município" }) as HTMLSelectElement;
    rerender(createElement(MunicipioNucleoSelect, { id: "municipio", nucleoId: null, value: "", onChange: vi.fn() }));
    expect(select.disabled).toBe(false);
    expect(select.required).toBe(true);
    expect(select.options.length).toBeGreaterThan(1);

    rerender(createElement(MunicipioNucleoSelect, { id: "municipio", nucleoId: "serra", value: "", onChange: vi.fn() }));
    expect(select.required).toBe(true);

    rerender(createElement(MunicipioNucleoSelect, { id: "municipio", nucleoId: "sem-cadastro", value: "", onChange: vi.fn() }));
    expect(select.disabled).toBe(true);
    expect(screen.getByText(/Não há municípios cadastrados/)).toBeTruthy();

    rerender(createElement(MunicipioNucleoSelect, { id: "municipio", nucleoId: "serra", value: "Município legado", onChange: vi.fn() }));
    expect(select.value).toBe("");
    expect(screen.getByText(/O dado foi preservado/)).toBeTruthy();
    expect([...select.options].map(({ text }) => text)).toEqual(["Selecione o município", "Fundão", "Serra"]);
  });
});

describe("instrumentos oficiais de OUVIR", () => {
  it("apresenta os quatro públicos e habilita os instrumentos oficiais disponíveis", () => {
    expect(instrumentosOuvir.map(({ id, disponivel }) => [id, disponivel])).toEqual([
      ["gestores_publicos", true],
      ["setor_produtivo", true],
      ["instituicoes_pesquisa_inovacao", true],
      ["inovadores", true],
    ]);
  });

  it("mantém o roteiro oficial completo do Instrumento 4 e não inclui marcação de GPS", () => {
    expect(blocosInovadores.map(({ titulo }) => titulo)).toEqual([
      "Bloco 1 – História e natureza da inovação", "Bloco 2 – Financiamento e apoio",
      "Bloco 3 – Impacto e maturidade", "Bloco 4 – Conexões",
      "Bloco 5 – Vínculo com a vocação territorial", "Bloco 6 – Lacunas",
      "Bloco 7 – Novas indicações (opcional)",
    ]);
    expect(blocosInovadores.flatMap(({ perguntas }) => perguntas.map(({ numero }) => numero)))
      .toEqual(["1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12", "13"]);
    expect(camposIdentificacaoInovadores.map(({ id }) => id)).not.toContain("gps");
    expect(blocosInovadores[0]?.perguntas[1]?.apoio).toContain("Não apresente o conceito");
    expect(blocosInovadores.at(-1)?.titulo).toContain("opcional");
  });

  it("inclui o roteiro Inovadores nas RPCs locais e mantém a consulta/impressão versionada", () => {
    const migration = readFileSync(join(process.cwd(), "supabase/migrations/20261209000200_instrumento4_inovadores.sql"), "utf8");
    expect(migration).toContain("'instituicoes_pesquisa_inovacao', 'inovadores'");
    expect(migration).toContain("'in_q1_historia'");
    expect(migration).toContain("'in_q12_oportunidades'");
    expect(migration).not.toContain("'in_q5_apoio_negado'");
    expect(migration).not.toContain("'in_q13_indicacoes'");
    expect(migration).toContain("versao_instrumento");
    expect(migration).toContain("p.ativo AND p.nucleo_id = p_nucleo_id AND r.role = 'CONECTOR'");
  });

  it("imprime as respostas do Instrumento 4 e mantém o Caderno de Campo no relatório", () => {
    const entrevista: EntrevistaOuvir = {
      id: "entrevista-inovadores", conector_id: "conector-1", nucleo_id: "serra", instrumento: "inovadores",
      status: "rascunho", versao_atual: 1, criado_em: "2026-12-09T00:00:00Z", atualizado_em: "2026-12-09T00:00:00Z",
      resposta: {
        id: "resposta-inovadores", entrevista_id: "entrevista-inovadores", versao: 1, versao_instrumento: "1.0",
        identificacao: { iniciativa_nome: "Iniciativa de teste", municipio: "Serra", entrevistado: "João" },
        respostas: Object.fromEntries(blocosInovadores.flatMap(({ perguntas }) => perguntas.map(({ id }) => [id, `Resposta ${id}`]))),
        caderno_campo: "Notas de campo Inovadores", status: "rascunho", enviado_em: null, criado_em: "2026-12-09T00:00:00Z",
      },
      historicoRespostas: [], avaliacoes: [],
    };
    const html = renderToStaticMarkup(createElement(RelatorioEntrevistaOuvir, { entrevista }));
    expect(html).toContain("Relatório de entrevista · Inovadores");
    expect(html).toContain("Resposta in_q13_indicacoes");
    expect(html).toContain("Notas de campo Inovadores");
    expect(html).not.toContain("Marcação de GPS");
    expect(html.indexOf("Caderno de Campo")).toBeGreaterThan(html.indexOf("Fechamento:"));
  });

  it("preserva os seis blocos, as dez perguntas e os apoios oficiais do Instrumento 2", () => {
    expect(blocosSetorProdutivo.map(({ titulo }) => titulo)).toEqual([
      "Bloco 1 – Percepção sobre inovação", "Bloco 2 – Estrutura e serviços da entidade",
      "Bloco 3 – Ambiente de negócios", "Bloco 4 – Vocações e potencialidades",
      "Bloco 5 – Lacunas", "Bloco 6 – Indicações (obrigatória)",
    ]);
    expect(blocosSetorProdutivo.flatMap(({ perguntas }) => perguntas.map(({ numero }) => numero))).toEqual(["1", "2", "3", "4", "5", "6", "7", "8", "9", "10"]);
    expect(blocosSetorProdutivo[0]?.perguntas[0]?.apoio).toContain("Não apresente o conceito do projeto antes da resposta espontânea");
    expect(blocosSetorProdutivo[2]?.perguntas[0]?.apoio).toContain("ao menos 3 obstáculos");
    expect(blocosSetorProdutivo[2]?.perguntas[1]?.apoio).toContain("Registre separadamente");
    expect(blocosSetorProdutivo.at(-1)?.perguntas[0]?.apoio).toContain("motivo da indicação");
    expect(camposIdentificacaoSetorProdutivo.map(({ id }) => id)).toContain("gps");
  });

  it("preserva os seis blocos, a numeração e o apoio ao entrevistador do Instrumento 1", () => {
    expect(blocosGestoresPublicos.map(({ titulo }) => titulo)).toEqual([
      "Bloco 1 – Percepção sobre inovação",
      "Bloco 2 – Infraestrutura e apoio institucional",
      "Bloco 3 – Cultura da inovação",
      "Bloco 4 – Vocações, potencialidades e desafios territoriais",
      "Bloco 5 – Articulação regional",
      "Bloco 6 – Indicações (obrigatória)",
    ]);
    expect(blocosGestoresPublicos.flatMap(({ perguntas }) => perguntas.map(({ numero }) => numero))).toEqual([
      "1", "2", "3", "4", "5.1", "5.2", "5.3", "6", "7", "8", "9", "10", "11", "12",
    ]);
    expect(blocosGestoresPublicos.at(-1)?.perguntas[0]?.apoio).toContain("motivo da indicação");
    expect(camposIdentificacaoGestores.map(({ id }) => id)).not.toContain("gps");
    expect(camposIdentificacaoComunsOuvir).toContainEqual({ id: "forma_realizacao", label: "Forma de realização", tipo: "selecao" });
    expect(formasRealizacaoEntrevista).toEqual([
      { valor: "individual", rotulo: "Individual" },
      { valor: "dupla", rotulo: "Com outros Conectores" },
    ]);
    expect(versaoInstrumentoGestores).toBe("1.0");
  });

  it("exibe o Caderno de Campo como seção final mesmo quando está vazio", () => {
    const entrevista: EntrevistaOuvir = {
      id: "entrevista-1", conector_id: "conector-1", nucleo_id: "serra", instrumento: "gestores_publicos",
      status: "pendente_validacao", versao_atual: 1, criado_em: "2026-12-07T00:00:00Z", atualizado_em: "2026-12-07T00:00:00Z",
      resposta: {
        id: "resposta-1", entrevista_id: "entrevista-1", versao: 1, versao_instrumento: "1.0",
        identificacao: { entrevistado: "Maria", municipio: "Serra", data_entrevista: "2026-12-07", forma_realizacao: "dupla" },
        respostas: {}, caderno_campo: "", status: "pendente_validacao", enviado_em: "2026-12-07T00:00:00Z", criado_em: "2026-12-07T00:00:00Z",
      },
      historicoRespostas: [{
        id: "resposta-1", entrevista_id: "entrevista-1", versao: 1, versao_instrumento: "1.0",
        identificacao: { entrevistado: "Maria", municipio: "Serra", data_entrevista: "2026-12-07", forma_realizacao: "dupla" },
        respostas: {}, caderno_campo: "", status: "pendente_validacao", enviado_em: "2026-12-07T00:00:00Z", criado_em: "2026-12-07T00:00:00Z",
      }],
      avaliacoes: [],
    };
    const html = renderToStaticMarkup(createElement(RelatorioEntrevistaOuvir, { entrevista }));
    expect(html.indexOf("Caderno de Campo")).toBeGreaterThan(html.indexOf("Fechamento:"));
    expect(html.indexOf("Caderno de Campo")).toBeGreaterThan(html.indexOf("Histórico de avaliação"));
    expect(html).toContain(">—</p>");
    expect(html).toContain("Forma de realização");
    expect(html).toContain("Com outros Conectores");
  });

  it("imprime identificação, respostas do Setor Produtivo e Caderno de Campo ao final", () => {
    const entrevista: EntrevistaOuvir = {
      id: "entrevista-sp", conector_id: "conector-1", nucleo_id: "serra", instrumento: "setor_produtivo",
      status: "pendente_validacao", versao_atual: 1, criado_em: "2026-12-07T00:00:00Z", atualizado_em: "2026-12-07T00:00:00Z",
      resposta: {
        id: "resposta-sp", entrevista_id: "entrevista-sp", versao: 1, versao_instrumento: "1.0",
        identificacao: { entrevistado: "João", municipio_sede: "Serra", entidade_nome: "Associação", gps: "-20.1, -40.2" },
        respostas: Object.fromEntries(blocosSetorProdutivo.flatMap(({ perguntas }) => perguntas.map(({ id }) => [id, `Resposta ${id}`]))),
        caderno_campo: "Anotações de campo", status: "pendente_validacao", enviado_em: "2026-12-07T00:00:00Z", criado_em: "2026-12-07T00:00:00Z",
      },
      historicoRespostas: [], avaliacoes: [],
    };
    const html = renderToStaticMarkup(createElement(RelatorioEntrevistaOuvir, { entrevista }));
    expect(html).toContain("Município-sede");
    expect(html).toContain("Marcação de GPS");
    expect(html).toContain("Resposta sp_q10_indicacoes");
    expect(html.indexOf("Caderno de Campo")).toBeGreaterThan(html.indexOf("Fechamento:"));
    expect(html).toContain("Anotações de campo");
  });

  it("renderiza o roteiro de Gestores Públicos e mantém os demais instrumentos fora do formulário", () => {
    const cliente = new QueryClient();
    const { container } = render(createElement(QueryClientProvider, { client: cliente }, createElement(FormularioGestoresPublicos, {
      nucleoId: "serra", userId: "conector-1", entrevista: undefined, onCancel: () => undefined, onComplete: () => undefined,
    })));
    fireEvent.click(screen.getByRole("button", { name: "Iniciar questionário" }));
    let html = container.innerHTML;
    for (const button of screen.getByRole("navigation", { name: "Etapas do questionário" }).querySelectorAll("button")) {
      fireEvent.click(button);
      html += container.innerHTML;
    }
    expect(html).toContain("Bloco 1");
    expect(html).toContain("Na sua visão, o que significa");
    expect(html).toContain("Pode indicar empreendedores, empresas ou iniciativas locais");
    expect(html).toContain("Caderno de Campo");
    expect(html).toContain("Forma de realização");
    expect(html).toContain('id="ouvir-municipio"');
    expect(html).toContain(">Serra</option>");
    expect(html).toContain('required=""');
    expect(html).toContain("Individual");
    expect(html).toContain("Com outros Conectores");
    expect(html).not.toContain("Marcação de GPS");
    expect(html).not.toContain("Instituições de Pesquisa e Inovação");
  });

  it("renderiza o Instrumento 2 independente, incluindo orientações, consentimento e Caderno de Campo", () => {
    const cliente = new QueryClient();
    const { container } = render(createElement(QueryClientProvider, { client: cliente }, createElement(FormularioSetorProdutivo, {
      nucleoId: "serra", userId: "conector-1", entrevista: undefined, onCancel: () => undefined, onComplete: () => undefined,
    })));
    fireEvent.click(screen.getByRole("button", { name: "Iniciar questionário" }));
    let html = container.innerHTML;
    for (const button of screen.getByRole("navigation", { name: "Etapas do questionário" }).querySelectorAll("button")) {
      fireEvent.click(button);
      html += container.innerHTML;
    }
    expect(html).toContain("Entrevista com o setor produtivo");
    expect(html).toContain("A entidade oferece algum serviço de apoio à inovação");
    expect(html).toContain("Pode indicar empresas ou empreendedores associados");
    expect(html).toContain("Notas metodológica e teórica");
    expect(html).toContain("Consentimento verbal para participação?");
    expect(html).toContain("Termo de Consentimento Livre e Esclarecido");
    expect(html).toContain("Caderno de Campo");
    expect(html).toContain('id="sp-municipio-sede"');
    expect(html).toContain("Forma de realização");
    expect(html).not.toContain("Gestores Públicos");
  });
});

describe("pontuação de entrevistas OUVIR", () => {
  it("grava 100 XP apenas na aprovação e protege cada entrevista contra duplicidade", () => {
    const migration = readFileSync(join(process.cwd(), "supabase/migrations/20261207000000_instrumentos_ouvir.sql"), "utf8");
    const avaliacao = migration.slice(migration.indexOf("CREATE FUNCTION public.avaliar_entrevista_ouvir"));

    expect(avaliacao).toContain("e.status = 'pendente_validacao' AND r.status = 'pendente_validacao'");
    expect(avaliacao).toMatch(/IF p_decisao = 'aprovada' THEN[\s\S]*?INSERT INTO public\.pontuacoes_missoes[\s\S]*?ON CONFLICT \(missao_id, referencia_tipo, referencia_id\) DO NOTHING;[\s\S]*?END IF;/);
    expect(avaliacao).toContain("'exp-escuta', 'entrevista_ouvir', p_entrevista_id, 100");
    expect(avaliacao).toContain("ON CONFLICT (missao_id, referencia_tipo, referencia_id) DO NOTHING");
  });

  it("exige Individual ou Em dupla no envio e não exige GPS", () => {
    const migration = readFileSync(join(process.cwd(), "supabase/migrations/20261207000000_instrumentos_ouvir.sql"), "utf8");
    const validacaoEnvio = migration.slice(migration.indexOf("CREATE FUNCTION public.enviar_entrevista_ouvir"), migration.indexOf("CREATE FUNCTION public.avaliar_entrevista_ouvir"));
    const validacaoGestores = validacaoEnvio.slice(0, validacaoEnvio.indexOf("IF v_instrumento = 'setor_produtivo'"));
    const funcoes = readFileSync(join(process.cwd(), "src/lib/ouvir.functions.ts"), "utf8");
    const formulario = readFileSync(join(process.cwd(), "src/components/jornada/FormularioGestoresPublicos.tsx"), "utf8");

    expect(validacaoEnvio).toContain("'forma_realizacao', '') NOT IN ('individual', 'dupla')");
    expect(validacaoGestores).not.toContain("'gps'");
    expect(funcoes).toContain("validarResponsaveisEntrevista");
    expect(formulario).toContain("validarResponsaveisOuvir(identificacao, userId, participantesIds)");
  });
});
