import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { AcompanhamentoMissoes } from "@/components/coordenacao/AcompanhamentoMissoes";
import { consolidarPainelCoordenacao } from "@/data/painelCoordenacao";
import { missoesExibidasConector } from "@/data/missoes.apresentacao";

const disponivel = { atividades: { disponivel: true }, ambientes: { disponivel: true }, suportes: { disponivel: true }, ouvir: { disponivel: true } };
const indisponivel = { atividades: { disponivel: false }, ambientes: { disponivel: true }, suportes: { disponivel: true }, ouvir: { disponivel: true } };

afterEach(cleanup);

function painel(dados: Partial<Parameters<typeof consolidarPainelCoordenacao>[0]> = {}) {
  return consolidarPainelCoordenacao({
    nucleos: [{ id: "n1", nome: "Núcleo Um" }],
    conectores: [{ id: "c1", nome: "Conector Um", nucleoId: "n1", ativo: true }],
    atividades: [], ambientes: [], suportes: [], ouvir: [],
    idsTeste: new Set(), idsDemonstrativos: new Set(),
    ...dados,
  });
}

describe("AcompanhamentoMissoes", () => {
  it("usa exatamente os títulos apresentados ao Conector e não mostra metas ou percentuais", () => {
    const resumo = painel();
    render(<AcompanhamentoMissoes progresso={resumo.progressoPorNucleo[0]!} disponibilidade={disponivel} />);

    for (const missao of missoesExibidasConector) expect(screen.getAllByText(missao.titulo)).toHaveLength(2);
    expect(screen.getAllByText("Sem registros").length).toBeGreaterThan(0);
    expect(screen.queryByText(/de \d+/)).toBeNull();
    expect(screen.queryByText(/%/)).toBeNull();
    expect(screen.queryByText(/meta/i)).toBeNull();
  });

  it("mostra XP, situações em português e pontos por registros aprovados; rascunhos não pontuam", () => {
    const resumo = painel({
      ambientes: [
        { id: "e1", conector_id: "c1", nucleo_id: "n1", nome: "Ambiente", status: "aprovado", created_at: "2026-12-06" },
      ],
      suportes: [
        { id: "s1", conector_id: "c1", nucleo_id: "n1", tipo: "Suporte", status: "ajustes_solicitados", criado_em: "2026-12-06" },
      ],
      ouvir: [
        { id: "o1", conector_id: "c1", nucleo_id: "n1", instrumento: "gestores_publicos", status: "em_validacao", criado_em: "2026-12-06" },
        { id: "o2", conector_id: "c1", nucleo_id: "n1", instrumento: "gestores_publicos", status: "rascunho", criado_em: "2026-12-06" },
      ],
      atividades: [
        { id: "a1", conector_id: "c1", conector_participante_id: null, nucleo_id: "n1", missao_id: "des-mapeamento-lacunas", titulo: "Lacuna", status: "aprovada", created_at: "2026-12-06" },
      ],
    });
    render(<AcompanhamentoMissoes progresso={resumo.progressoPorNucleo[0]!} disponibilidade={disponivel} />);

    expect(screen.getAllByText("50 XP")).toHaveLength(6);
    expect(screen.getAllByText("40 XP")).toHaveLength(4);
    expect(screen.getAllByText("100 XP")).toHaveLength(8);
    expect(screen.getAllByText("40 pts")).toHaveLength(2);
    expect(screen.getAllByText("50 pts")).toHaveLength(2);
    expect(screen.getAllByText("Em validação").length).toBeGreaterThan(1);
    expect(screen.getAllByText("Ajustes solicitados").length).toBeGreaterThan(1);
    expect(screen.getAllByText("Com aprovados")).toHaveLength(4);
    expect(screen.queryByText(/rascunho/i)).toBeNull();
  });

  it("mostra 'Missões anteriores' somente quando há registros antigos e oculta códigos de status", () => {
    const vazio = painel();
    const { rerender } = render(<AcompanhamentoMissoes progresso={vazio.progressoPorNucleo[0]!} disponibilidade={disponivel} />);
    expect(screen.queryByText("Missões anteriores")).toBeNull();

    const comAnterior = painel({
      atividades: [
        { id: "antiga", conector_id: "c1", conector_participante_id: null, nucleo_id: "n1", missao_id: "exp-mapear-ator", titulo: "Atividade antiga", status: "status_interno_desconhecido", created_at: "2026-12-06" },
      ],
    });
    rerender(<AcompanhamentoMissoes progresso={comAnterior.progressoPorNucleo[0]!} disponibilidade={disponivel} />);
    expect(screen.getAllByText("Missões anteriores")).toHaveLength(4);
    expect(screen.getAllByText("Situação não identificada")).toHaveLength(2);
    expect(screen.queryByText("status_interno_desconhecido")).toBeNull();
  });

  it("indica fontes indisponíveis em vez de apresentar seus valores como zero", () => {
    const resumo = painel();
    render(<AcompanhamentoMissoes progresso={resumo.progressoPorNucleo[0]!} disponibilidade={indisponivel} />);
    expect(screen.getAllByText("dados indisponíveis nesta versão").length).toBeGreaterThan(0);
  });
});
