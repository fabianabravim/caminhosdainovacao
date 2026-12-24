import { useId, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, Search } from "lucide-react";
import {
  artigosVizinhos,
  buscarNaWiki,
  formatarDataWiki,
  listarArtigos,
  listarSecoes,
  obterArtigo,
  obterSecao,
} from "@/data/wiki";
import { BlocosArtigoWiki } from "./BlocosArtigoWiki";
import { LayoutWiki, TITULO_WIKI } from "./LayoutWiki";

const classeFoco =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";
const classeTituloPagina = "font-brand-condensed text-2xl font-semibold leading-tight text-foreground sm:text-3xl";
const classeBotao = `inline-flex min-h-11 items-center gap-2 rounded-md border border-border bg-surface px-4 text-sm font-semibold text-foreground hover:bg-secondary ${classeFoco}`;

const contarArtigos = (total: number) => (total === 1 ? "1 artigo" : `${total} artigos`);

function SeloEmBreve() {
  return <span className="inline-flex rounded-full bg-muted px-2.5 py-0.5 text-xs font-semibold text-muted-foreground">Em breve</span>;
}

/** /wiki — busca e cartões das seções. */
export function PaginaInicialWiki() {
  const [termo, setTermo] = useState("");
  const idBusca = useId();
  const resultados = buscarNaWiki(termo);
  const consultaAtiva = termo.trim().length > 0;
  return (
    <LayoutWiki trilha={[{ rotulo: TITULO_WIKI }]}>
      <section aria-labelledby="wiki-busca-titulo" className="min-w-0">
        <h2 id="wiki-busca-titulo" className={classeTituloPagina}>Buscar na Wiki</h2>
        <form role="search" className="mt-3" onSubmit={(evento) => evento.preventDefault()}>
          <label htmlFor={idBusca} className="text-sm font-medium text-foreground">
            Termo de busca
          </label>
          <div className="relative mt-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <input
              id={idBusca}
              type="search"
              value={termo}
              onChange={(evento) => setTermo(evento.target.value)}
              className={`min-h-11 w-full min-w-0 rounded-md border border-input bg-surface py-2 pl-9 pr-3 text-base text-foreground ${classeFoco}`}
            />
          </div>
        </form>
        <div aria-live="polite" className="mt-3 text-sm text-muted-foreground" data-resumo-busca>
          {consultaAtiva
            ? resultados.length
              ? `${resultados.length === 1 ? "1 resultado" : `${resultados.length} resultados`} para "${termo.trim()}".`
              : `Nenhum resultado para "${termo.trim()}".`
            : null}
        </div>
        {consultaAtiva && resultados.length ? (
          <ul className="mt-3 space-y-3" aria-label="Resultados da busca">
            {resultados.map(({ artigo, secao, trecho }) => (
              <li key={`${secao.id}/${artigo.id}`} className="panel min-w-0 rounded-lg p-4">
                <Link
                  to="/wiki/$secao/$artigo"
                  params={{ secao: secao.id, artigo: artigo.id }}
                  className={`inline-flex min-h-11 items-center break-words rounded-sm font-semibold text-primary underline-offset-4 hover:underline ${classeFoco}`}
                >
                  {artigo.titulo}
                </Link>
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{secao.titulo}</p>
                <p className="mt-1 break-words text-sm text-muted-foreground">{trecho}</p>
              </li>
            ))}
          </ul>
        ) : null}
      </section>

      <section aria-labelledby="wiki-secoes-titulo" className="mt-8 min-w-0">
        <h2 id="wiki-secoes-titulo" className={classeTituloPagina}>Seções</h2>
        <ul className="mt-4 grid gap-4 sm:grid-cols-2">
          {listarSecoes().map((secao) => {
            const total = listarArtigos(secao.id).length;
            return (
              <li key={secao.id} className="panel flex min-w-0 flex-col rounded-lg p-5" data-secao-wiki={secao.id}>
                <h3 className="text-lg font-semibold leading-snug">
                  <Link
                    to="/wiki/$secao"
                    params={{ secao: secao.id }}
                    className={`inline-flex min-h-11 items-center break-words rounded-sm text-foreground underline-offset-4 hover:text-primary hover:underline ${classeFoco}`}
                  >
                    {secao.titulo}
                  </Link>
                </h3>
                <p className="mt-1 break-words text-base leading-relaxed text-muted-foreground">{secao.resumo}</p>
                <p className="mt-3 text-sm font-medium text-muted-foreground">
                  {secao.emBreve ? <SeloEmBreve /> : contarArtigos(total)}
                </p>
              </li>
            );
          })}
        </ul>
      </section>
    </LayoutWiki>
  );
}

/** Tela amigável para seção/artigo inexistente. */
export function WikiNaoEncontrado() {
  return (
    <LayoutWiki trilha={[{ rotulo: TITULO_WIKI, to: "/wiki" }, { rotulo: "Não encontrado" }]}>
      <section aria-labelledby="wiki-nao-encontrado" className="panel min-w-0 rounded-lg p-6" data-wiki-nao-encontrado>
        <h2 id="wiki-nao-encontrado" className={classeTituloPagina}>Conteúdo não encontrado</h2>
        <p className="mt-2 text-base leading-relaxed text-muted-foreground">
          Não encontramos esta página da Wiki. Confira o endereço ou volte ao início da Wiki.
        </p>
        <Link to="/wiki" className={`${classeBotao} mt-5`}>
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Voltar para a Wiki
        </Link>
      </section>
    </LayoutWiki>
  );
}

/** /wiki/$secao — lista de artigos ou aviso "Em breve". */
export function PaginaSecaoWiki({ secaoId }: { secaoId: string }) {
  const secao = obterSecao(secaoId);
  if (!secao) return <WikiNaoEncontrado />;
  const artigos = listarArtigos(secao.id);
  return (
    <LayoutWiki secaoAtual={secao.id} trilha={[{ rotulo: TITULO_WIKI, to: "/wiki" }, { rotulo: secao.titulo }]}>
      <section aria-labelledby="wiki-secao-titulo" className="min-w-0">
        <h2 id="wiki-secao-titulo" className={classeTituloPagina}>{secao.titulo}</h2>
        <p className="mt-2 max-w-3xl break-words text-base leading-relaxed text-muted-foreground">{secao.resumo}</p>
        {secao.emBreve ? (
          <div className="panel mt-5 rounded-lg p-5" data-aviso-em-breve>
            <SeloEmBreve />
            {secao.avisoEmBreve ? <p className="mt-2 text-base leading-relaxed text-foreground">{secao.avisoEmBreve}</p> : null}
          </div>
        ) : (
          <ul className="mt-5 space-y-4">
            {artigos.map((artigo) => (
              <li key={artigo.id} className="panel min-w-0 rounded-lg p-5" data-artigo-wiki={artigo.id}>
                <h3 className="text-lg font-semibold leading-snug">
                  <Link
                    to="/wiki/$secao/$artigo"
                    params={{ secao: secao.id, artigo: artigo.id }}
                    className={`inline-flex min-h-11 items-center break-words rounded-sm text-foreground underline-offset-4 hover:text-primary hover:underline ${classeFoco}`}
                  >
                    {artigo.titulo}
                  </Link>
                </h3>
                <p className="mt-1 break-words text-base leading-relaxed text-muted-foreground">{artigo.resumo}</p>
                <p className="mt-2 text-sm text-muted-foreground">Última atualização: {formatarDataWiki(artigo.atualizadoEm)}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </LayoutWiki>
  );
}

/** /wiki/$secao/$artigo — artigo com anterior/próximo. */
export function PaginaArtigoWiki({ secaoId, artigoId }: { secaoId: string; artigoId: string }) {
  const secao = obterSecao(secaoId);
  const artigo = obterArtigo(secaoId, artigoId);
  if (!secao || !artigo) return <WikiNaoEncontrado />;
  const { anterior, proximo } = artigosVizinhos(artigo);
  return (
    <LayoutWiki
      secaoAtual={secao.id}
      artigoAtual={artigo.id}
      trilha={[
        { rotulo: TITULO_WIKI, to: "/wiki" },
        { rotulo: secao.titulo, to: "/wiki/$secao", secao: secao.id },
        { rotulo: artigo.titulo },
      ]}
    >
      <article aria-labelledby="wiki-artigo-titulo" className="min-w-0 max-w-3xl">
        <h2 id="wiki-artigo-titulo" className={`${classeTituloPagina} break-words`}>{artigo.titulo}</h2>
        <p className="mt-2 text-sm text-muted-foreground" data-atualizado-em>
          Última atualização: {formatarDataWiki(artigo.atualizadoEm)}
        </p>
        <div className="mt-5">
          <BlocosArtigoWiki blocos={artigo.blocos} />
        </div>
        {anterior || proximo ? (
          <nav aria-label="Navegação entre artigos" className="mt-8 grid gap-3 border-t border-border pt-5 sm:grid-cols-2">
            {anterior ? (
              <Link
                to="/wiki/$secao/$artigo"
                params={{ secao: secao.id, artigo: anterior.id }}
                rel="prev"
                className={`${classeBotao} justify-start py-2`}
              >
                <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="min-w-0 break-words text-left">
                  <span className="block text-xs font-medium text-muted-foreground">Anterior</span>
                  {anterior.titulo}
                </span>
              </Link>
            ) : <span aria-hidden="true" className="hidden sm:block" />}
            {proximo ? (
              <Link
                to="/wiki/$secao/$artigo"
                params={{ secao: secao.id, artigo: proximo.id }}
                rel="next"
                className={`${classeBotao} justify-end py-2 sm:col-start-2`}
              >
                <span className="min-w-0 break-words text-right">
                  <span className="block text-xs font-medium text-muted-foreground">Próximo</span>
                  {proximo.titulo}
                </span>
                <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
              </Link>
            ) : null}
          </nav>
        ) : null}
      </article>
    </LayoutWiki>
  );
}
