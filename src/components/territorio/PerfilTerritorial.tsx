import { Fragment, useRef, type KeyboardEvent } from "react";
import { MapPinned } from "lucide-react";
import { BlocoTerritorial, SemDados } from "@/components/territorio/OrigemDado";
import { NucleoNome } from "@/components/territorio/NucleoNome";
import { ResultadosDoNucleo } from "@/components/territorio/ResultadosNucleos";
import { municipiosParaChips } from "@/data/municipiosNucleo";
import { nomeNucleoExibicao, nucleoMap } from "@/data/nucleos";
import {
  areasPerfilTerritorial,
  referenciaDoNucleo,
  type AreaPerfilTerritorial,
} from "@/data/territorios.config";
import { cn } from "@/lib/utils";

/** Etiqueta das abas de referência: aparece uma vez, no selo de fonte do primeiro bloco do painel. */
const ETIQUETA_CONTEXTO = "Contexto do território";

/**
 * Perfil Territorial — resultados reais do Núcleo (totais aprovados) e contexto de referência.
 * A aba é controlada pela rota (search param ?aba=), para sobreviver a recarga e ao "voltar".
 */
export function PerfilTerritorial({
  nucleoId,
  aba,
  aoSelecionarAba,
}: {
  nucleoId: string;
  aba: AreaPerfilTerritorial;
  aoSelecionarAba: (aba: AreaPerfilTerritorial) => void;
}) {
  const area = aba;
  const nucleo = nucleoMap[nucleoId];
  const referencia = referenciaDoNucleo(nucleoId);
  const nomeNucleo = nomeNucleoExibicao(nucleoId);
  const chipsMunicipios = municipiosParaChips(nomeNucleo, referencia.municipios);
  const abas = useRef<Record<string, HTMLButtonElement | null>>({});

  if (!nucleo) {
    return <section className="panel rounded-lg p-5"><h2 className="text-xl font-semibold">Núcleo {nomeNucleo}</h2><SemDados texto="Detalhes territoriais não disponíveis" nota="Verifique o território selecionado no mapa." /></section>;
  }

  const moverFoco = (evento: KeyboardEvent<HTMLButtonElement>) => {
    const indice = areasPerfilTerritorial.findIndex(({ id }) => id === area);
    const ultimo = areasPerfilTerritorial.length - 1;
    const destino = {
      ArrowRight: indice === ultimo ? 0 : indice + 1,
      ArrowLeft: indice === 0 ? ultimo : indice - 1,
      Home: 0,
      End: ultimo,
    }[evento.key];
    if (destino === undefined) return;
    evento.preventDefault();
    const proxima = areasPerfilTerritorial[destino]!.id;
    aoSelecionarAba(proxima);
    abas.current[proxima]?.focus();
  };

  return (
    <div className="space-y-5">
      <header className="relative overflow-hidden rounded-lg bg-brand-dark px-4 py-5 text-primary-foreground sm:px-8 sm:py-8">
        <div className="topo-lines absolute inset-0 opacity-35" />
        <div className="relative min-w-0 max-w-2xl">
          <p className="flex items-center gap-1.5 text-xs font-semibold tracking-[0.04em] text-energy">
            <MapPinned aria-hidden="true" className="h-3.5 w-3.5 shrink-0" /> Perfil territorial · Região {nucleo.regiao}
          </p>
          <h2 className="mt-1.5 break-words font-brand-condensed text-3xl font-semibold leading-tight sm:mt-2 sm:text-5xl">
            <NucleoNome nucleoId={nucleoId} />
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-primary-foreground/70 sm:mt-3 sm:text-base">
            Conheça o território e acompanhe os resultados aprovados do trabalho dos Conectores.
          </p>
          {chipsMunicipios === null || chipsMunicipios.length ? (
            <div className="mt-3 sm:mt-4" data-testid="municipios-nucleo">
              <p className="mb-1.5 text-[0.65rem] font-semibold tracking-[0.08em] text-primary-foreground/70 sm:mb-2">Municípios do Núcleo</p>
              <Municipios municipios={chipsMunicipios ?? []} escuro />
            </div>
          ) : null}
          <div className="mt-3 text-xs leading-relaxed text-primary-foreground/70 sm:mt-4">
            {referencia.apresentacao ? (
              <p>{referencia.apresentacao}</p>
            ) : (
              <p>
                <span className="font-medium text-primary-foreground">Apresentação territorial ainda não disponível.</span>{" "}
                Será incorporada a partir dos estudos de referência do território.
              </p>
            )}
          </div>
        </div>
      </header>

      <div
        role="tablist"
        aria-label="Áreas do Perfil Territorial"
        className="grid grid-cols-2 gap-2 sm:flex sm:flex-nowrap sm:items-center"
      >
        {areasPerfilTerritorial.map((a) => {
          const ativa = area === a.id;
          return (
            <Fragment key={a.id}>
              {a.id === "vocacoes" ? (
                <span aria-hidden="true" data-separador-contexto className="hidden h-6 w-px shrink-0 self-center bg-border sm:block" />
              ) : null}
              <button
                type="button"
                role="tab"
                id={`aba-perfil-${a.id}`}
                aria-selected={ativa}
                aria-controls={`painel-perfil-${a.id}`}
                tabIndex={ativa ? 0 : -1}
                ref={(elemento) => { abas.current[a.id] = elemento; }}
                onClick={() => aoSelecionarAba(a.id)}
                onKeyDown={moverFoco}
                className={cn(
                  "inline-flex min-h-11 w-full min-w-0 items-center justify-center rounded-md border px-3 py-1.5 text-center text-xs font-medium leading-tight transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:w-auto sm:shrink-0 sm:whitespace-nowrap",
                  ativa ? "border-primary bg-primary font-semibold text-primary-foreground shadow-sm" : "border-input bg-surface text-foreground hover:bg-accent hover:text-accent-foreground",
                )}
              >
                {a.rotulo}
              </button>
            </Fragment>
          );
        })}
      </div>

      <div role="tabpanel" id={`painel-perfil-${area}`} aria-labelledby={`aba-perfil-${area}`} tabIndex={0} className="space-y-3 focus-visible:outline-none">
      {area === "resultados" ? <ResultadosDoNucleo nucleoId={nucleoId} /> : null}

      {area === "vocacoes" ? (
        <BlocoTerritorial
          titulo="Vocações do território"
          descricao="Vocações econômicas e territoriais previamente identificadas nos documentos de referência."
          origem="referencia"
          fonte={referencia.fonte}
          etiqueta={ETIQUETA_CONTEXTO}
        >
          {referencia.vocacoes.length ? (
            <ul className="flex flex-wrap gap-2">
              {referencia.vocacoes.map((v) => (
                <li
                  key={v}
                  className="rounded-full border border-primary/25 bg-primary/10 px-3.5 py-1.5 text-sm font-medium text-primary"
                >
                  {v}
                </li>
              ))}
            </ul>
          ) : (
            <SemDados nota="As vocações de cada Núcleo serão incorporadas a partir dos documentos de referência." />
          )}
        </BlocoTerritorial>
      ) : null}

      {area === "potencialidades" ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <BlocoTerritorial
            titulo="Potencialidades"
            descricao="Linha de base territorial já existente."
            origem="referencia"
            fonte={referencia.fonte}
            etiqueta={ETIQUETA_CONTEXTO}
          >
            <ListaTerritorial itens={referencia.potencialidades} />
          </BlocoTerritorial>
          <BlocoTerritorial
            titulo="Desafios"
            descricao="Desafios apontados pelos estudos — não confundir com as lacunas descobertas em campo."
            origem="referencia"
            fonte={referencia.fonte}
          >
            <ListaTerritorial itens={referencia.desafios} />
          </BlocoTerritorial>
        </div>
      ) : null}

      {area === "inovacao" ? (
        <BlocoTerritorial
          titulo="Inovação no território"
          descricao="Leitura inicial proveniente dos estudos de referência, a ser aprofundada no trabalho de campo."
          origem="referencia"
          fonte={referencia.fonte}
          etiqueta={ETIQUETA_CONTEXTO}
        >
          <div className="grid gap-4 lg:grid-cols-2">
            <div>
              <p className="text-[0.62rem] font-semibold uppercase tracking-[0.16em] text-lilac">
                Pontos fortes identificados
              </p>
              <div className="mt-2.5">
                <ListaTerritorial
                  itens={referencia.inovacaoPontosFortes}
                  notaVazia={
                    referencia.inovacaoEmConsolidacao
                      ? "Pontos fortes identificados — dados de referência em consolidação"
                      : undefined
                  }
                />
              </div>
            </div>
            <div>
              <p className="text-[0.62rem] font-semibold uppercase tracking-[0.16em] text-energy-foreground">
                Pontos a investigar
              </p>
              <div className="mt-2.5">
                <ListaTerritorial
                  itens={referencia.inovacaoPontosAInvestigar}
                  notaVazia={
                    referencia.inovacaoEmConsolidacao
                      ? "Pontos a investigar — dados de referência em consolidação"
                      : undefined
                  }
                />
              </div>
            </div>
          </div>
        </BlocoTerritorial>
      ) : null}

      </div>
    </div>
  );
}

function Municipios({ municipios, escuro = false }: { municipios: string[]; escuro?: boolean }) {
  if (!municipios.length) {
    return (
      <p className={cn("text-xs leading-relaxed", escuro ? "text-primary-foreground/60" : "text-muted-foreground")}>
        Municípios vinculados: composição oficial em incorporação.
      </p>
    );
  }
  return (
    <ul className="flex min-w-0 flex-wrap gap-1.5">
      {municipios.map((m) => (
        <li
          key={m}
          className={cn(
            "max-w-full break-words rounded-full border px-2.5 py-1 text-xs",
            escuro ? "border-primary-foreground/25 bg-primary-foreground/10" : "border-border/70 bg-surface/70",
          )}
        >
          {m}
        </li>
      ))}
    </ul>
  );
}

function ListaTerritorial({ itens, notaVazia }: { itens: string[]; notaVazia?: string | undefined }) {
  if (!itens.length) {
    return (
      <SemDados
        texto={notaVazia ?? "Dados de referência em consolidação"}
        nota={notaVazia ? "" : "Conteúdo a ser incorporado a partir dos documentos de referência."}
      />
    );
  }
  return (
    <ul className="space-y-2">
      {itens.map((item) => (
        <li key={item} className="grid grid-cols-[auto_minmax(0,1fr)] gap-2.5 text-sm leading-relaxed">
          <span aria-hidden="true" className="mt-1.5 h-1.5 w-1.5 rounded-full bg-lilac" />
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}
