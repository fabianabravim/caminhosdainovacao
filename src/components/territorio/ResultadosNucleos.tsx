import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { RefreshCw } from "lucide-react";
import { SeloOrigem } from "@/components/territorio/OrigemDado";
import { Button } from "@/components/ui/button";
import { movimentosApresentacao } from "@/data/movimentos.apresentacao";
import {
  INSTRUMENTOS_RESULTADO_OUVIR,
  ROTULOS_RESULTADO_NUCLEO,
  gruposResultadosNucleo,
  type GrupoResultadosNucleo,
  type ResultadosNucleo,
  type TipoResultadoNucleo,
} from "@/data/resultadosNucleos";
import { cn } from "@/lib/utils";
import { useResultadosNucleos } from "@/hooks/use-resultados-nucleos";

export const TEXTO_APOIO_RESULTADOS = "Registros aprovados pela Coordenação. Atualizado a cada acesso.";

const formatar = (valor: number) => valor.toLocaleString("pt-BR");
const aprovados = (valor: number) => (valor === 1 ? "aprovado" : "aprovados");

export function AvisoResultadosIndisponiveis({ aoTentarNovamente, tentando }: { aoTentarNovamente: () => void; tentando: boolean }) {
  return (
    <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-dashed border-border/80 bg-surface/50 px-4 py-3">
      <p className="text-sm text-muted-foreground">Resultados indisponíveis no momento. Tente novamente.</p>
      <Button type="button" variant="outline" size="sm" onClick={aoTentarNovamente} disabled={tentando} className="min-h-11 sm:min-h-9">
        <RefreshCw aria-hidden="true" className={tentando ? "animate-spin" : undefined} />
        Tentar novamente
      </Button>
    </div>
  );
}

function CarregandoResultados() {
  return <p role="status" className="rounded-md border border-border/70 bg-surface/50 px-4 py-3 text-sm text-muted-foreground">Carregando resultados…</p>;
}

/** Ícone e cor de cada letra: os mesmos da página de Missões e do cadastro (movimentos.apresentacao.ts). */
const apresentacaoDoGrupo = (id: GrupoResultadosNucleo["id"]) => movimentosApresentacao.find((movimento) => movimento.id === id);

function TituloGrupo({ grupo, id, nivel }: { grupo: GrupoResultadosNucleo; id?: string; nivel: "h3" | "span" }) {
  const apresentacao = apresentacaoDoGrupo(grupo.id);
  const Titulo = nivel;
  return (
    <Titulo id={id} className="flex min-w-0 items-center gap-2 break-words font-semibold leading-tight">
      {apresentacao ? <apresentacao.Icon aria-hidden="true" className={cn("h-4 w-4 shrink-0", apresentacao.textoClasse)} /> : null}
      <span className="min-w-0">{grupo.titulo}</span>
    </Titulo>
  );
}

type LinhaGrupo = { chave: string; rotulo: string; total: number; atributos: Record<string, string> };

/** Linhas de um cartão: no Ouvir, os 4 instrumentos; nas demais letras, os tipos da letra. */
function linhasDoGrupo(grupo: GrupoResultadosNucleo, resultado: ResultadosNucleo): LinhaGrupo[] {
  return grupo.tipos.flatMap(({ tipo, total }): LinhaGrupo[] => tipo === "ouvir"
    ? INSTRUMENTOS_RESULTADO_OUVIR.map(({ id, rotulo }) => ({
        chave: `ouvir:${id}`, rotulo, total: resultado.escutasPorInstrumento[id], atributos: { "data-instrumento": id },
      }))
    : [{ chave: tipo, rotulo: ROTULOS_RESULTADO_NUCLEO[tipo], total, atributos: { "data-tipo-resultado": tipo } }]);
}

/** Linha única de todos os cartões: rótulo à esquerda (quebra livre), número à direita alinhado à primeira linha. */
function LinhaResultado({ rotulo, total, atributos }: LinhaGrupo) {
  return (
    <li className="flex min-w-0 items-baseline justify-between gap-3 py-2 text-sm" data-linha-resultado {...atributos}>
      <span className="min-w-0 break-words">{rotulo}</span>
      <span className="shrink-0 font-semibold tabular-nums">{formatar(total)}</span>
    </li>
  );
}

function SecaoGrupo({ grupo, resultado }: { grupo: GrupoResultadosNucleo; resultado: ResultadosNucleo }) {
  const apresentacao = apresentacaoDoGrupo(grupo.id);
  const idTitulo = `resultado-grupo-${resultado.nucleoId}-${grupo.id}`;
  return (
    <section
      aria-labelledby={idTitulo}
      data-grupo-resultado={grupo.id}
      className={cn("min-w-0 rounded-md border border-t-4 border-border/70 bg-background/60 px-4 py-3", apresentacao?.bordaClasse ?? "border-t-border")}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <TituloGrupo grupo={grupo} id={idTitulo} nivel="h3" />
        {grupo.total === null ? null : (
          <p className="shrink-0 text-xs text-muted-foreground" data-total-grupo>
            <span className="break-all font-brand-condensed text-3xl font-semibold leading-none tabular-nums text-foreground">{formatar(grupo.total)}</span>{" "}
            {aprovados(grupo.total)}
          </p>
        )}
      </div>
      {grupo.total === null ? (
        <p className="mt-2 text-sm font-medium text-foreground">Em definição</p>
      ) : (
        <ul className="mt-3 flex flex-col divide-y divide-border/50 border-t border-border/60" aria-label={`Registros de ${grupo.nome}`}>
          {linhasDoGrupo(grupo, resultado).map((linha) => <LinhaResultado key={linha.chave} {...linha} />)}
        </ul>
      )}
    </section>
  );
}

function PainelResultadosNucleo({ resultado }: { resultado: ResultadosNucleo }) {
  return (
    <div className="space-y-4">
      <div className="rounded-md border border-primary/25 bg-primary/5 px-4 py-4">
        <p className="text-xs text-muted-foreground">Total de registros aprovados</p>
        <p className="mt-1 break-all font-brand-condensed text-4xl font-semibold leading-none tabular-nums" data-testid="total-aprovados-nucleo">
          {formatar(resultado.totalAprovados)}
        </p>
      </div>
      <div className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 lg:grid-cols-3" aria-label="Totais por letra da ROTA" role="group" data-grade-resultados>
        {gruposResultadosNucleo(resultado).map((grupo) => <SecaoGrupo key={grupo.id} grupo={grupo} resultado={resultado} />)}
      </div>
    </div>
  );
}

/** Aba "Resultados" do Perfil Territorial: só os totais aprovados do Núcleo aberto. */
/** `subtitulo` e `acao` são opcionais: o Perfil Territorial usa o texto padrão; o Meu Núcleo leva ao perfil. */
export function ResultadosDoNucleo({ nucleoId, subtitulo = TEXTO_APOIO_RESULTADOS, acao }: { nucleoId: string; subtitulo?: string; acao?: ReactNode }) {
  const consulta = useResultadosNucleos();
  const resultado = consulta.data?.find((item) => item.nucleoId === nucleoId);
  return (
    <section aria-labelledby="titulo-resultados-nucleo" className="min-w-0 rounded-lg border border-border/70 bg-surface/70 p-4 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 id="titulo-resultados-nucleo" className="font-brand-condensed text-2xl font-semibold leading-tight">Resultados do Núcleo</h3>
          <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-muted-foreground">{subtitulo}</p>
        </div>
        <SeloOrigem origem="caminhos" />
      </div>
      <div className="mt-4">
        {consulta.isPending ? <CarregandoResultados /> : null}
        {consulta.isError ? <AvisoResultadosIndisponiveis aoTentarNovamente={() => void consulta.refetch()} tentando={consulta.isFetching} /> : null}
        {consulta.isSuccess && resultado ? <PainelResultadosNucleo resultado={resultado} /> : null}
      </div>
      {acao ? <div className="mt-4">{acao}</div> : null}
    </section>
  );
}

/** Lista do mapa: os 14 Núcleos em ordem alfabética, sem classificação nem destaque. */
export function ResultadosDosNucleos() {
  const consulta = useResultadosNucleos();
  return (
    <section aria-labelledby="titulo-resultados-nucleos" className="mt-6 min-w-0 rounded-lg border border-border/70 bg-surface/70 p-4 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id="titulo-resultados-nucleos" className="font-brand-condensed text-2xl font-semibold leading-tight">Resultados dos Núcleos</h2>
          <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-muted-foreground">
            {TEXTO_APOIO_RESULTADOS} Núcleos em ordem alfabética.
          </p>
        </div>
        <SeloOrigem origem="caminhos" />
      </div>
      <div className="mt-4">
        {consulta.isPending ? <CarregandoResultados /> : null}
        {consulta.isError ? <AvisoResultadosIndisponiveis aoTentarNovamente={() => void consulta.refetch()} tentando={consulta.isFetching} /> : null}
        {consulta.isSuccess ? (
          <ul className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 lg:grid-cols-3" aria-label="Núcleos em ordem alfabética" data-grade-resultados>
            {consulta.data.map((resultado) => {
              const grupos = gruposResultadosNucleo(resultado);
              return (
                <li key={resultado.nucleoId} className="min-w-0" data-nucleo-resultado={resultado.nucleoId}>
                  <Link
                    to="/territorio/$nucleoId"
                    params={{ nucleoId: resultado.nucleoId }}
                    search={{ aba: "resultados" }}
                    className="block h-full rounded-md border border-border/70 bg-background/60 px-4 py-3 transition-colors hover:border-primary/40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  >
                    <span className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                      <span className="min-w-0 break-words font-medium">Núcleo {resultado.nome}</span>
                      <span className="shrink-0 text-xs text-muted-foreground">
                        <span className="font-semibold tabular-nums text-foreground">{formatar(resultado.totalAprovados)}</span> {aprovados(resultado.totalAprovados)}
                      </span>
                    </span>
                    <span className="mt-2 flex flex-col gap-1 border-t border-border/60 pt-2 text-xs leading-4 text-muted-foreground">
                      {grupos.map((grupo) => (
                        <span key={grupo.id} className="flex min-w-0 items-baseline justify-between gap-3" data-resumo={grupo.id}>
                          <TituloGrupo grupo={grupo} nivel="span" />
                          <span className="shrink-0 text-sm font-semibold tabular-nums text-foreground">
                            {grupo.total === null ? "Em definição" : formatar(grupo.total)}
                          </span>
                        </span>
                      ))}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : null}
      </div>
    </section>
  );
}
