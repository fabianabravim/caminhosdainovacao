import { nomeMovimento } from "@/data/movimentos";
import {
  missoesExibidasConector,
  rotulosResumoAcompanhamento,
  type FonteMissaoExibida,
} from "@/data/missoes.apresentacao";
import type { consolidarPainelCoordenacao } from "@/data/painelCoordenacao";
import { TabelaResponsiva } from "@/components/coordenacao/TabelaResponsiva";

type Progresso = ReturnType<typeof consolidarPainelCoordenacao>["progressoPorNucleo"][number];
type Disponibilidade = Record<FonteMissaoExibida, { disponivel: boolean }>;

function resumoStatus(registros: Progresso["registros"]) {
  const aprovados = registros.filter((r) => r.statusValidacao === "aprovado").length;
  const emValidacao = registros.filter((r) => r.statusValidacao === "em_validacao").length;
  const ajustesSolicitados = registros.filter((r) => r.statusValidacao === "ajustes_solicitados").length;
  const desconhecidos = registros.filter((r) => r.statusValidacao === "desconhecido").length;
  const situacao = ajustesSolicitados > 0
    ? rotulosResumoAcompanhamento.ajustesSolicitados
    : emValidacao > 0
      ? rotulosResumoAcompanhamento.emValidacao
      : aprovados > 0
        ? rotulosResumoAcompanhamento.comAprovados
        : desconhecidos > 0
          ? rotulosResumoAcompanhamento.desconhecido
          : rotulosResumoAcompanhamento.semRegistros;
  return { aprovados, emValidacao, ajustesSolicitados, situacao };
}

export function AcompanhamentoMissoes({ progresso, disponibilidade }: {
  progresso: Progresso;
  disponibilidade: Disponibilidade;
}) {
  const detalhes = missoesExibidasConector.map((missao) => {
    const registros = progresso.registros.filter((registro) => registro.missaoId === missao.missaoId
      && registro.fonte === missao.fonte
      && (missao.instrumento === undefined || registro.instrumento === missao.instrumento));
    const disponivel = disponibilidade[missao.fonte]?.disponivel !== false;
    return {
      ...missao,
      registros,
      ...resumoStatus(registros),
      disponivel,
      pontos: registros.filter((r) => r.statusValidacao === "aprovado").length * missao.xpPorRegistro,
    };
  });
  const registrosAnteriores = progresso.registros.filter((registro) => !detalhes.some((missao) =>
    missao.missaoId === registro.missaoId
    && missao.fonte === registro.fonte
    && (missao.instrumento === undefined || missao.instrumento === registro.instrumento)));
  const statusAnterior = resumoStatus(registrosAnteriores);
  const todasFontesDisponiveis = Object.values(disponibilidade).every(({ disponivel }) => disponivel);
  const pontosVisiveis = detalhes.reduce((total, missao) => total + missao.pontos, 0);
  const pontosAnteriores = progresso.pontuacao - pontosVisiveis;
  const indisponivel = "dados indisponíveis nesta versão";

  return <div className="space-y-5">
    {(["reconhecer", "ouvir", "traduzir", "articular"] as const).map((movimento) => {
      const missoes = detalhes.filter((missao) => missao.movimento === movimento);
      return <section key={movimento} aria-labelledby={`missao-${movimento}`} className="space-y-3">
        <h3 id={`missao-${movimento}`} className="font-brand text-lg font-semibold">Missões · {nomeMovimento[movimento]}</h3>
        <TabelaResponsiva
          rotulo={`Missões ${nomeMovimento[movimento]}`}
          linhas={missoes}
          chave={(missao) => `${missao.missaoId}-${missao.instrumento ?? missao.fonte}`}
          colunas={[
            { id: "missao", rotulo: "Missão", render: (missao) => missao.titulo },
            { id: "xp", rotulo: "XP por registro", render: (missao) => missao.disponivel ? `${missao.xpPorRegistro} XP` : indisponivel },
            { id: "aprovados", rotulo: "Aprovados", render: (missao) => missao.disponivel ? missao.aprovados : indisponivel },
            { id: "validacao", rotulo: "Em validação", render: (missao) => missao.disponivel ? missao.emValidacao : indisponivel },
            { id: "ajustes", rotulo: "Ajustes solicitados", render: (missao) => missao.disponivel ? missao.ajustesSolicitados : indisponivel },
            { id: "pontos", rotulo: "Pontos", render: (missao) => missao.disponivel ? `${missao.pontos.toLocaleString("pt-BR")} pts` : indisponivel },
            { id: "situacao", rotulo: "Situação", render: (missao) => missao.disponivel ? missao.situacao : indisponivel },
          ]}
        />
      </section>;
    })}

    {registrosAnteriores.length > 0 ? <section aria-labelledby="missoes-anteriores" className="space-y-3">
      <h3 id="missoes-anteriores" className="font-brand text-lg font-semibold">Missões anteriores</h3>
      <TabelaResponsiva
        rotulo="Missões anteriores"
        linhas={[{
          id: "anteriores",
          xpPorRegistro: todasFontesDisponiveis ? "Não se aplica" : indisponivel,
          aprovados: todasFontesDisponiveis ? statusAnterior.aprovados : indisponivel,
          emValidacao: todasFontesDisponiveis ? statusAnterior.emValidacao : indisponivel,
          ajustesSolicitados: todasFontesDisponiveis ? statusAnterior.ajustesSolicitados : indisponivel,
          pontos: todasFontesDisponiveis ? `${pontosAnteriores.toLocaleString("pt-BR")} pts` : indisponivel,
          situacao: todasFontesDisponiveis ? statusAnterior.situacao : indisponivel,
        }]}
        chave={(linha) => linha.id}
        colunas={[
          { id: "missao", rotulo: "Missão", render: () => "Missões anteriores" },
          { id: "xp", rotulo: "XP por registro", render: (linha) => linha.xpPorRegistro },
          { id: "aprovados", rotulo: "Aprovados", render: (linha) => linha.aprovados },
          { id: "validacao", rotulo: "Em validação", render: (linha) => linha.emValidacao },
          { id: "ajustes", rotulo: "Ajustes solicitados", render: (linha) => linha.ajustesSolicitados },
          { id: "pontos", rotulo: "Pontos", render: (linha) => linha.pontos },
          { id: "situacao", rotulo: "Situação", render: (linha) => linha.situacao },
        ]}
      />
    </section> : null}
  </div>;
}