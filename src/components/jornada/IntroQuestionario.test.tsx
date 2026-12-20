import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { IntroQuestionario } from "@/components/jornada/IntroQuestionario";
import { missaoTerritorialMap } from "@/data/missoes.config";

afterEach(cleanup);

describe("IntroQuestionario", () => {
  it("usa a mesma estrutura para Ambientes e Suporte e recebe XP da configuração", () => {
    const props = {
      descricao: "Descrição do módulo.",
      instrucoes: <ul className="list-disc space-y-1 pl-5"><li>Instrução específica.</li></ul>,
      aoVoltar: vi.fn(),
      aoIniciar: vi.fn(),
    };
    const ambiente = render(<IntroQuestionario {...props} titulo="Mapeamento de Ambientes" pontosXp={missaoTerritorialMap["exp-ambiente"]?.pontuacao ?? 0} />);
    const estruturaAmbientes = ambiente.container.firstElementChild?.className;
    expect(ambiente.container.querySelector("p.border-t")?.textContent).toContain("+50 XP após validação da Coordenação");
    ambiente.unmount();

    const suporte = render(<IntroQuestionario {...props} titulo="Mapeamento de Suporte" pontosXp={missaoTerritorialMap["rec-mapeamento-suporte"]?.pontuacao ?? 0} />);
    expect(suporte.container.firstElementChild?.className).toBe(estruturaAmbientes);
    expect(suporte.container.querySelector("p.border-t")?.textContent).toContain("+40 XP após validação da Coordenação");
    expect(screen.getByText("Instrução específica.")).toBeTruthy();
    expect(missaoTerritorialMap["rec-mapeamento-suporte"]?.pontuacao).toBe(40);
  });

  it("permite ocultar instruções mantendo XP e botões no cartão compartilhado", () => {
    render(<IntroQuestionario titulo="Entrevista com gestores públicos" descricao="Descrição do instrumento." instrucoes={<p>Abertura padrão que não deve aparecer.</p>} pontosXp={missaoTerritorialMap["exp-escuta"]?.pontuacao ?? 0} mostrarInstrucoes={false} aoVoltar={vi.fn()} aoIniciar={vi.fn()} />);
    expect(screen.queryByText("Instruções para preenchimento")).toBeNull();
    expect(screen.queryByText("Abertura padrão que não deve aparecer.")).toBeNull();
    expect(screen.getByText((_, element) => element?.tagName === "P" && element.textContent?.includes("+100 XP") === true)).toBeTruthy();
    expect(screen.getByRole("button", { name: /Voltar/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Iniciar questionário/ })).toBeTruthy();
  });
});
