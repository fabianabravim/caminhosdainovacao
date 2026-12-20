import { describe, expect, it } from "vitest";
import { consolidarPainelCoordenacao } from "@/data/painelCoordenacao";
import { calcularMissoes, somarPontuacao } from "@/data/pontuacao";

describe("consolidação do painel da Coordenação", () => {
  const base = {
    nucleos: [{ id: "n1", nome: "Núcleo Um" }],
    conectores: [
      { id: "c1", nome: "Conector Um", nucleoId: "n1", ativo: true },
      { id: "teste", nome: "Conta de teste", nucleoId: null, ativo: true },
    ],
    atividades: [
      { id: "a1", conector_id: "c1", conector_participante_id: "c1", nucleo_id: "n1", titulo: "Atividade em dupla", status: "aprovada", created_at: "2026-12-05T12:00:00Z" },
      { id: "a1", conector_id: "c1", conector_participante_id: "c1", nucleo_id: "n1", titulo: "Atividade em dupla", status: "aprovada", created_at: "2026-12-05T12:00:00Z" },
      { id: "a2", conector_id: "teste", conector_participante_id: null, nucleo_id: null, titulo: "Teste", status: "aprovada", created_at: "2026-12-05T12:00:00Z" },
    ],
    ambientes: [{ id: "e1", conector_id: "c1", nucleo_id: "n1", nome: "Ambiente", status: "em_validacao", created_at: "2026-12-06T12:00:00Z" }],
    suportes: [],
    ouvir: [],
    pontuacoes: [{ user_id: "c1", nucleo_id: "n1", pontos: 50, created_at: "2026-12-07T12:00:00Z" }, { user_id: "teste", nucleo_id: "n1", pontos: 99, created_at: "2026-12-07T12:00:00Z" }],
    idsTeste: new Set(["teste"]),
    idsDemonstrativos: new Set<string>(),
    agora: new Date("2026-12-14T12:00:00Z"),
  };

  it("exclui o escopo de teste e conta atividade em dupla uma vez no território", () => {
    const resultado = consolidarPainelCoordenacao(base);
    expect(resultado.registros).toBe(2);
    expect(resultado.porNucleo[0]?.registros).toBe(2);
    expect(resultado.porNucleo[0]?.pontuacaoOficial).toBe(0);
    expect(resultado.porConector[0]?.registrosRealizados).toBe(2);
    expect(resultado.porConector[0]?.participacoesEmDupla).toBe(0);
    expect(resultado.pontuacaoOficial).toBe(0);
    expect(resultado.registrosRecentes.some((r) => r.conectorId === "teste")).toBe(false);
  });

  it("exclui atividade demonstrativa pelo marcador próprio existente", () => {
    const resultado = consolidarPainelCoordenacao({
      ...base,
      atividades: [...base.atividades, {
        id: "demo", conector_id: "c1", conector_participante_id: null, nucleo_id: "n1",
        titulo: "Atividade demonstrativa", status: "aprovada", created_at: "2026-12-08T12:00:00Z", demonstrativo: true,
      }],
    });
    expect(resultado.atividades).toBe(1);
    expect(resultado.registrosRecentes.some(({ id }) => id === "demo")).toBe(false);
  });

  it("mantém totais separados por tipo e status sem inventar registros", () => {
    const resultado = consolidarPainelCoordenacao(base);
    expect(resultado.atividades).toBe(1);
    expect(resultado.ambientes).toBe(1);
    expect(resultado.aguardandoAnalise).toBe(1);
    expect(resultado.aprovados).toBe(1);
  });

  it("agrupa a produção pelas jornadas explícitas e mantém a soma igual ao total oficial", () => {
    const resultado = consolidarPainelCoordenacao({
      ...base,
      atividades: [
        { id: "reconhecer", conector_id: "c1", conector_participante_id: "c1", nucleo_id: "n1", missao_id: "exp-mapear-ator", titulo: "Atividade em dupla", status: "aprovada", created_at: "2026-12-05T12:00:00Z" },
        { id: "reconhecer", conector_id: "c1", conector_participante_id: "c1", nucleo_id: "n1", missao_id: "exp-mapear-ator", titulo: "Atividade repetida", status: "aprovada", created_at: "2026-12-05T12:00:00Z" },
        { id: "traduzir", conector_id: "c1", conector_participante_id: null, nucleo_id: "n1", missao_id: "des-mapeamento-lacunas", titulo: "Lacuna", status: "em_validacao", created_at: "2026-12-05T12:00:00Z" },
        { id: "sem-id", conector_id: "c1", conector_participante_id: null, nucleo_id: "n1", missao_id: null, titulo: "Sem missão", status: "rascunho", created_at: "2026-12-05T12:00:00Z" },
        { id: "sem-missao-conhecida", conector_id: "c1", conector_participante_id: null, nucleo_id: "n1", missao_id: "des-missao-desconhecida", titulo: "Missão não mapeada", status: "rejeitada", created_at: "2026-12-05T12:00:00Z" },
        { id: "teste-oficial", conector_id: "teste", conector_participante_id: null, nucleo_id: null, missao_id: "exp-mapear-ator", titulo: "Teste", status: "aprovada", created_at: "2026-12-05T12:00:00Z" },
      ],
      ambientes: [{ id: "ambiente", conector_id: "c1", nucleo_id: "n1", nome: "Ambiente", status: "aprovado", created_at: "2026-12-05T12:00:00Z" }],
      suportes: [{ id: "suporte", conector_id: "c1", nucleo_id: "n1", tipo: "Programa", status: "ajustes_solicitados", criado_em: "2026-12-05T12:00:00Z" }],
      ouvir: [{ id: "entrevista", conector_id: "c1", nucleo_id: "n1", instrumento: "gestores_publicos", status: "pendente_validacao", criado_em: "2026-12-05T12:00:00Z" }],
    });
    const porJornada = new Map(resultado.producaoPorJornada.map((jornada) => [jornada.id, jornada]));
    const somaJornadas = resultado.producaoPorJornada.reduce((total, jornada) => total + jornada.total, 0);

    expect(somaJornadas).toBe(resultado.registros);
    expect(porJornada.get("reconhecer")).toMatchObject({ total: 3, aprovados: 2, aguardandoAnalise: 0, composicao: { atividade: 1, ambiente: 1, suporte: 1, ouvir: 0 } });
    expect(porJornada.get("ouvir")).toMatchObject({ total: 1, aguardandoAnalise: 1, composicao: { ouvir: 1 } });
    expect(porJornada.get("traduzir")).toMatchObject({ total: 1, aguardandoAnalise: 1, composicao: { atividade: 1 } });
    expect(porJornada.get("articular")?.total).toBe(0);
    expect(porJornada.get("sem-jornada")).toMatchObject({ total: 2, composicao: { atividade: 2 } });
  });

  it("calcula progresso individual por missão, incluindo participação em dupla e excluindo teste/rascunho", () => {
    const resultado = consolidarPainelCoordenacao({
      ...base,
      conectores: [
        ...base.conectores,
        { id: "c2", nome: "Conector Dois", nucleoId: "n1", ativo: true },
      ],
      atividades: [
        { id: "dupla", conector_id: "c1", conector_participante_id: "c2", nucleo_id: "n1", missao_id: "exp-mapear-ator", titulo: "Atividade", status: "aprovada", created_at: "2026-12-05T12:00:00Z" },
        { id: "rascunho", conector_id: "c1", conector_participante_id: null, nucleo_id: "n1", missao_id: "exp-mapear-ator", titulo: "Rascunho", status: "rascunho", created_at: "2026-12-05T12:00:00Z" },
        { id: "teste-missao", conector_id: "teste", conector_participante_id: null, nucleo_id: null, missao_id: "exp-mapear-ator", titulo: "Teste", status: "aprovada", created_at: "2026-12-05T12:00:00Z" },
      ],
    });
    const conectorUm = resultado.progressoPorConector.find((item) => item.id === "c1");
    const conectorDois = resultado.progressoPorConector.find((item) => item.id === "c2");
    expect(conectorUm?.missoes.find((missao) => missao.id === "exp-mapear-ator")?.progressoAtual).toBe(1);
    expect(conectorDois?.missoes.find((missao) => missao.id === "exp-mapear-ator")?.progressoAtual).toBe(1);
    expect(resultado.progressoPorConector.some((item) => item.id === "teste")).toBe(false);
  });

  it("conta atividade em dupla uma única vez no progresso do Núcleo", () => {
    const resultado = consolidarPainelCoordenacao({
      ...base,
      atividades: [
        { id: "dupla", conector_id: "c1", conector_participante_id: "c1", nucleo_id: "n1", missao_id: "exp-mapear-ator", titulo: "Atividade", status: "aprovada", created_at: "2026-12-05T12:00:00Z" },
        { id: "dupla", conector_id: "c1", conector_participante_id: "c1", nucleo_id: "n1", missao_id: "exp-mapear-ator", titulo: "Atividade duplicada", status: "aprovada", created_at: "2026-12-05T12:00:00Z" },
        { id: "teste-missao", conector_id: "teste", conector_participante_id: null, nucleo_id: "n1", missao_id: "exp-mapear-ator", titulo: "Teste", status: "aprovada", created_at: "2026-12-05T12:00:00Z" },
      ],
    });
    const missao = resultado.progressoPorNucleo[0]?.missoes.find((item) => item.id === "exp-mapear-ator");
    expect(missao?.progressoAtual).toBe(1);
    expect(missao?.registrosEmValidacao).toBe(0);
    expect(resultado.progressoPorNucleo[0]?.movimentos.reconhecer).toBeGreaterThan(0);
  });

  it("usa status das fontes de Ambientes, Suporte e OUVIR sem incluir rascunhos", () => {
    const resultado = consolidarPainelCoordenacao({
      ...base,
      ambientes: [
        { id: "ambiente-pendente", conector_id: "c1", nucleo_id: "n1", nome: "Ambiente", status: "em_validacao", created_at: "2026-12-06T12:00:00Z" },
      ],
      suportes: [
        { id: "suporte-aprovado", conector_id: "c1", nucleo_id: "n1", tipo: "Programa", status: "aprovado", criado_em: "2026-12-06T12:00:00Z" },
        { id: "suporte-rascunho", conector_id: "c1", nucleo_id: "n1", tipo: "Rascunho", status: "rascunho", criado_em: "2026-12-06T12:00:00Z" },
      ],
      ouvir: [
        { id: "ouvir-enviada", conector_id: "c1", nucleo_id: "n1", instrumento: "gestores_publicos", status: "pendente_validacao", criado_em: "2026-12-06T12:00:00Z" },
        { id: "ouvir-rascunho", conector_id: "c1", nucleo_id: "n1", instrumento: "Gestores Públicos", status: "rascunho", criado_em: "2026-12-06T12:00:00Z" },
      ],
    });
    const missao = (id: string) => resultado.progressoPorConector[0]?.missoes.find((item) => item.id === id);
    expect(missao("exp-ambiente")?.registrosEmValidacao).toBe(1);
    expect(missao("rec-mapeamento-suporte")?.progressoAtual).toBe(1);
    expect(missao("exp-escuta")?.registrosEmValidacao).toBe(1);
    expect(missao("exp-escuta")?.progressoAtual).toBe(0);
  });

  it("mantém o total do Conector igual ao somarPontuacao da Jornada para os mesmos registros", () => {
    const resultado = consolidarPainelCoordenacao({
      ...base,
      atividades: [
        { id: "lacuna", conector_id: "c1", conector_participante_id: null, nucleo_id: "n1", missao_id: "des-mapeamento-lacunas", titulo: "Lacuna", status: "aprovada", created_at: "2026-12-06" },
        { id: "articulacao", conector_id: "c1", conector_participante_id: null, nucleo_id: "n1", missao_id: "tra-articulacoes-realizadas", titulo: "Articulação", status: "aprovada", created_at: "2026-12-06" },
      ],
      ambientes: [{ id: "ambiente-aprovado", conector_id: "c1", nucleo_id: "n1", nome: "Ambiente", status: "aprovado", created_at: "2026-12-06" }],
      suportes: [{ id: "suporte-aprovado", conector_id: "c1", nucleo_id: "n1", tipo: "Programa", status: "aprovado", criado_em: "2026-12-06" }],
      ouvir: [{ id: "entrevista-aprovada", conector_id: "c1", nucleo_id: "n1", instrumento: "gestores_publicos", status: "aprovado", criado_em: "2026-12-06" }],
    });
    const progresso = resultado.progressoPorConector.find(({ id }) => id === "c1")!;
    const pontosJornada = somarPontuacao(calcularMissoes(progresso.registros.flatMap((registro) =>
      registro.missaoId && registro.statusValidacao !== "desconhecido"
        ? [{ id: registro.id, missaoId: registro.missaoId, statusValidacao: registro.statusValidacao }]
        : [])));

    expect(progresso.pontuacao).toBe(280);
    expect(progresso.pontuacao).toBe(pontosJornada);
    expect(resultado.porConector.find(({ id }) => id === "c1")?.pontuacaoOficial).toBe(progresso.pontuacao);
    expect(resultado.pontuacaoOficial).toBe(progresso.pontuacao);
  });

  it("atribui uma atividade em dupla a cada Conector, mas uma vez só ao Núcleo", () => {
    const resultado = consolidarPainelCoordenacao({
      ...base,
      conectores: [
        { id: "c1", nome: "Conector Um", nucleoId: "n1", ativo: true },
        { id: "c2", nome: "Conector Dois", nucleoId: "n1", ativo: true },
      ],
      atividades: [{ id: "dupla", conector_id: "c1", conector_participante_id: "c2", nucleo_id: "n1", missao_id: "tra-articulacoes-realizadas", titulo: "Articulação", status: "aprovada", created_at: "2026-12-06" }],
    });

    expect(resultado.progressoPorConector.find(({ id }) => id === "c1")?.pontuacao).toBe(50);
    expect(resultado.progressoPorConector.find(({ id }) => id === "c2")?.pontuacao).toBe(50);
    expect(resultado.progressoPorNucleo[0]?.pontuacao).toBe(100);
    expect(resultado.porConector[0]?.pontuacaoOficial).toBe(50);
    expect(resultado.porConector[1]?.pontuacaoOficial).toBe(50);
    expect(resultado.porNucleo[0]?.pontuacaoOficial).toBe(100);
  });

  it("atribui XP integral dos cinco formulários a cada participante sem duplicar produção", () => {
    const participantes = ["c2", "c3", "c4", "c5"];
    const membros = ["c1", ...participantes].map((id) => ({ id, nome: id, nucleoId: id === "c1" ? "n1" : "n2", ativo: true }));
    const extras = { conector_participante_id: "c2", participantes_adicionais_ids: ["c3", "c4", "c5"] };
    const resultado = consolidarPainelCoordenacao({
      ...base,
      nucleos: [{ id: "n1", nome: "Núcleo autor" }, { id: "n2", nome: "Núcleo participantes" }],
      conectores: membros,
      atividades: [
        { id: "oportunidade", conector_id: "c1", nucleo_id: "n1", missao_id: "des-mapeamento-oportunidades", titulo: "Oportunidade", status: "aprovada", created_at: "2026-12-06", ...extras },
        { id: "lacuna", conector_id: "c1", nucleo_id: "n1", missao_id: "des-mapeamento-lacunas", titulo: "Lacuna", status: "aprovada", created_at: "2026-12-06", ...extras },
        { id: "articulacao", conector_id: "c1", nucleo_id: "n1", missao_id: "tra-articulacoes-realizadas", titulo: "Articulação", status: "aprovada", created_at: "2026-12-06", ...extras },
      ],
      ambientes: [{ id: "ambiente", conector_id: "c1", nucleo_id: "n1", ...extras, nome: "Ambiente", status: "aprovado", created_at: "2026-12-06" }],
      suportes: [{ id: "suporte", conector_id: "c1", nucleo_id: "n1", ...extras, tipo: "Programa", status: "aprovado", criado_em: "2026-12-06" }],
    });
    const porConector = new Map(resultado.progressoPorConector.map(({ id, pontuacao }) => [id, pontuacao]));
    expect(porConector.get("c1")).toBe(230);
    for (const id of participantes) expect(porConector.get(id)).toBe(230);
    expect(resultado.registros).toBe(5);
    expect(resultado.porNucleo.find(({ id }) => id === "n1")?.registros).toBe(5);
    expect(resultado.porNucleo.find(({ id }) => id === "n1")?.pontuacaoOficial).toBe(230);
    expect(resultado.porNucleo.find(({ id }) => id === "n2")?.pontuacaoOficial).toBe(920);
  });

  it("atribui 100 XP de uma entrevista a cada participante no Núcleo atual, contando o registro oficial uma vez", () => {
    const resultado = consolidarPainelCoordenacao({
      ...base,
      atividades: [], ambientes: [], suportes: [],
      nucleos: [{ id: "n1", nome: "Núcleo Um" }, { id: "n2", nome: "Núcleo Dois" }],
      conectores: [
        { id: "c1", nome: "Autora", nucleoId: "n1", ativo: true },
        { id: "c2", nome: "Participante", nucleoId: "n2", ativo: true },
        { id: "teste", nome: "Conta de teste", nucleoId: null, ativo: true },
      ],
      ouvir: [{
        id: "ouvir-1", conector_id: "c1", nucleo_id: "n1", instrumento: "gestores_publicos", status: "aprovada", criado_em: "2026-12-06",
        identificacao: { participantes: [
          { id: "c1", nome: "Autora", nucleo: "Núcleo Um" },
          { id: "c2", nome: "Participante", nucleo: "Núcleo antigo" },
        ] },
      }],
    });
    expect(resultado.registros).toBe(1);
    expect(resultado.ouvir).toBe(1);
    expect(resultado.porNucleo.find(({ id }) => id === "n1")?.registros).toBe(1);
    expect(resultado.progressoPorConector.find(({ id }) => id === "c1")?.pontuacao).toBe(100);
    expect(resultado.progressoPorConector.find(({ id }) => id === "c2")?.pontuacao).toBe(100);
    expect(resultado.progressoPorNucleo.find(({ id }) => id === "n1")?.pontuacao).toBe(100);
    expect(resultado.progressoPorNucleo.find(({ id }) => id === "n2")?.pontuacao).toBe(100);
    expect(resultado.pontuacaoOficial).toBe(200);
  });

  it("atribui registros legados de dupla pelos responsaveis_1/2 sem duplicar a entrevista", () => {
    const resultado = consolidarPainelCoordenacao({
      ...base,
      atividades: [], ambientes: [], suportes: [],
      conectores: [
        { id: "c1", nome: "Autora", nucleoId: "n1", ativo: true },
        { id: "c2", nome: "Participante", nucleoId: "n1", ativo: true },
      ],
      ouvir: [{
        id: "ouvir-legado", conector_id: "c1", nucleo_id: "n1", instrumento: "inovadores", status: "aprovada", criado_em: "2026-12-06",
        identificacao: { forma_realizacao: "dupla", responsavel_1_id: "c1", responsavel_2_id: "c2" },
      }],
    });
    expect(resultado.registros).toBe(1);
    expect(resultado.progressoPorConector.find(({ id }) => id === "c1")?.pontuacao).toBe(100);
    expect(resultado.progressoPorConector.find(({ id }) => id === "c2")?.pontuacao).toBe(100);
    expect(resultado.porNucleo[0]?.registros).toBe(1);
    expect(resultado.progressoPorNucleo[0]?.pontuacao).toBe(200);
  });

  it("soma seis entrevistas aprovadas por XP oficial e nao concede bonus legado", () => {
    const resultado = consolidarPainelCoordenacao({
      ...base,
      atividades: [
        ...Array.from({ length: 10 }, (_, i) => ({ id: `ator-${i}`, conector_id: "c1", conector_participante_id: null, nucleo_id: "n1", missao_id: "exp-mapear-ator", titulo: "Ativo", status: "aprovada", created_at: "2026-12-06" })),
        ...Array.from({ length: 5 }, (_, i) => ({ id: `iniciativa-${i}`, conector_id: "c1", conector_participante_id: null, nucleo_id: "n1", missao_id: "des-iniciativa", titulo: "Iniciativa", status: "aprovada", created_at: "2026-12-06" })),
        ...Array.from({ length: 4 }, (_, i) => ({ id: `oportunidade-${i}`, conector_id: "c1", conector_participante_id: null, nucleo_id: "n1", missao_id: "des-oportunidade", titulo: "Oportunidade", status: "aprovada", created_at: "2026-12-06" })),
      ],
      ouvir: Array.from({ length: 6 }, (_, i) => ({ id: `ouvir-${i}`, conector_id: "c1", nucleo_id: "n1", instrumento: "gestores_publicos", status: "aprovado", criado_em: "2026-12-06" })),
    });
    expect(resultado.progressoPorConector.find(({ id }) => id === "c1")?.pontuacao).toBe(600);
    expect(resultado.porConector.find(({ id }) => id === "c1")?.pontuacaoOficial).toBe(600);
    expect(resultado.pontuacaoOficial).toBe(600);
  });

  it.each([
    ["Ambientes", "ambiente", "exp-ambiente", 50],
    ["Suporte", "suporte", "rec-mapeamento-suporte", 40],
  ] as const)("atribui uma vez o XP de %s aprovado ao autor e participante", (nome, tipo, missaoId, xp) => {
    const registro = tipo === "ambiente"
      ? { id: `aprovado-${tipo}`, conector_id: "c1", conector_participante_id: "c2", nucleo_id: "n1", nome, status: "aprovado", created_at: "2026-12-06" }
      : { id: `aprovado-${tipo}`, conector_id: "c1", conector_participante_id: "c2", nucleo_id: "n1", tipo: nome, status: "aprovado", criado_em: "2026-12-06" };
    const resultado = consolidarPainelCoordenacao({
      ...base,
      conectores: [
        { id: "c1", nome: "Autor", nucleoId: "n1", ativo: true },
        { id: "c2", nome: "Participante", nucleoId: "n1", ativo: true },
      ],
      atividades: [],
      ambientes: tipo === "ambiente" ? [registro as typeof base.ambientes[number], registro as typeof base.ambientes[number]] : [],
      suportes: tipo === "suporte" ? [registro as typeof base.suportes[number], registro as typeof base.suportes[number]] : [],
      ouvir: [],
    });

    expect(resultado.progressoPorConector.find(({ id }) => id === "c1")?.pontuacao).toBe(xp);
    expect(resultado.progressoPorConector.find(({ id }) => id === "c2")?.pontuacao).toBe(xp);
    expect(resultado.progressoPorConector.find(({ id }) => id === "c1")?.missoes.find(({ id }) => id === missaoId)?.registrosPontuaveis).toBe(1);
    expect(resultado.progressoPorConector.find(({ id }) => id === "c2")?.missoes.find(({ id }) => id === missaoId)?.registrosPontuaveis).toBe(1);
  });

  it.each(["rascunho", "em_validacao", "ajustes_solicitados"] as const)(
    "nao concede XP por Ambientes/Suporte em status %s", (status) => {
      const ambiente = { id: "ambiente", conector_id: "c1", conector_participante_id: "c2", nucleo_id: "n1", nome: "Ambiente", status, created_at: "2026-12-06" };
      const suporte = { id: "suporte", conector_id: "c1", conector_participante_id: "c2", nucleo_id: "n1", tipo: "Suporte", status, criado_em: "2026-12-06" };
      const resultado = consolidarPainelCoordenacao({
        ...base,
        conectores: [
          { id: "c1", nome: "Autor", nucleoId: "n1", ativo: true },
          { id: "c2", nome: "Participante", nucleoId: "n1", ativo: true },
        ],
        atividades: [], ambientes: [ambiente], suportes: [suporte], ouvir: [],
      });

      for (const id of ["c1", "c2"]) expect(resultado.progressoPorConector.find(({ id: conectorId }) => conectorId === id)?.pontuacao).toBe(0);
    },
  );

  it("Articulações Realizadas: autor e 2 participantes recebem 50 XP cada, uma vez, e a conta de teste fica fora", () => {
    const articulacao = {
      id: "art", conector_id: "c1", conector_participante_id: "c2", participantes_adicionais_ids: ["c3", "teste"],
      forma_realizacao: "dupla" as const, nucleo_id: "n1", missao_id: "tra-articulacoes-realizadas",
      titulo: "Reunião: Reunião técnica", status: "aprovada", created_at: "2026-12-06",
    };
    const resultado = consolidarPainelCoordenacao({
      ...base,
      conectores: [
        { id: "c1", nome: "Autor", nucleoId: "n1", ativo: true },
        { id: "c2", nome: "Participante Dois", nucleoId: "n1", ativo: true },
        { id: "c3", nome: "Participante Três", nucleoId: "n1", ativo: true },
        { id: "teste", nome: "Conta de teste", nucleoId: "n1", ativo: true },
      ],
      // A mesma linha repetida não pode gerar pontuação em dobro.
      atividades: [articulacao, { ...articulacao }],
      ambientes: [], suportes: [], ouvir: [],
    });
    const pontos = new Map(resultado.porConector.map(({ id, pontuacaoOficial }) => [id, pontuacaoOficial]));
    expect(pontos.get("c1")).toBe(50);
    expect(pontos.get("c2")).toBe(50);
    expect(pontos.get("c3")).toBe(50);
    expect(pontos.has("teste")).toBe(false);
    expect(resultado.registros).toBe(1);
    expect(resultado.porNucleo[0]?.pontuacaoOficial).toBe(150);
  });

  it("não concede pontos retroativos a pesquisadores de Articulações antigas sem colunas de participantes", () => {
    const resultado = consolidarPainelCoordenacao({
      ...base,
      conectores: [
        { id: "c1", nome: "Autor", nucleoId: "n1", ativo: true },
        { id: "c2", nome: "Pesquisador antigo", nucleoId: "n1", ativo: true },
      ],
      atividades: [{
        id: "art-legado", conector_id: "c1", conector_participante_id: null, participantes_adicionais_ids: [], forma_realizacao: null,
        nucleo_id: "n1", missao_id: "tra-articulacoes-realizadas", titulo: "Articulação antiga", status: "aprovada", created_at: "2026-11-06",
      }],
      ambientes: [], suportes: [], ouvir: [],
    });
    const pontos = new Map(resultado.porConector.map(({ id, pontuacaoOficial }) => [id, pontuacaoOficial]));
    expect(pontos.get("c1")).toBe(50);
    expect(pontos.get("c2")).toBe(0);
  });
});
