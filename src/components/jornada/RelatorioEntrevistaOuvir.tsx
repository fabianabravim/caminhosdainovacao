import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { blocosGestoresPublicos, blocosSetorProdutivo, fechamentoInstrumentoGestores, fechamentoInstrumentoSetorProdutivo, formasRealizacaoEntrevista, instrumentosOuvir } from "@/data/instrumentosOuvir";
import { blocosInstituicoesPesquisa, fechamentoInstrumentoInstituicoes } from "@/data/instrumentoInstituicoes";
import { blocosInovadores, fechamentoInstrumentoInovadores } from "@/data/instrumentoInovadores";
import type { EntrevistaOuvir } from "@/lib/ouvir.functions";
import { obterUrlTermoConsentimentoOuvir } from "@/lib/ouvir.functions";
import { listaParticipantesOuvir } from "@/data/participantesOuvir";
import { EvidenciasEntrevistaOuvirSomenteLeitura } from "@/components/jornada/EvidenciasEntrevistaOuvirSomenteLeitura";

const statusLabel: Record<EntrevistaOuvir["status"], string> = {
  rascunho: "Rascunho",
  pendente_validacao: "Pendente de validação",
  ajustes_solicitados: "Ajustes solicitados",
  aprovada: "Aprovada · entrevista concluída",
};

function resumoResponsaveisOuvir(identificacao: Record<string, string>, autorId?: string) {
  const forma = formasRealizacaoEntrevista.find(({ valor }) => valor === identificacao["forma_realizacao"])?.rotulo ?? "Não informada";
  const responsaveis = listaParticipantesOuvir(identificacao, autorId).map(({ nome, nucleo }) => `${nome} — Núcleo ${nucleo}`);
  return { forma, responsaveis: responsaveis.length ? responsaveis : [] };
}

export function RelatorioEntrevistaOuvir({ entrevista }: { entrevista: EntrevistaOuvir }) {
  const [imprimindo, setImprimindo] = useState(false);
  const [termoUrl, setTermoUrl] = useState<string | null>(null);
  const [erroTermo, setErroTermo] = useState<string | null>(null);
  const [carregandoTermo, setCarregandoTermo] = useState(false);
  const gerarUrlTermo = useServerFn(obterUrlTermoConsentimentoOuvir);
  const instrumento = instrumentosOuvir.find(({ id }) => id === entrevista.instrumento)?.titulo ?? entrevista.instrumento;
  const blocos = entrevista.instrumento === "setor_produtivo" ? blocosSetorProdutivo
    : entrevista.instrumento === "instituicoes_pesquisa_inovacao" ? blocosInstituicoesPesquisa
      : entrevista.instrumento === "inovadores" ? blocosInovadores : blocosGestoresPublicos;
  const meta = entrevista.resposta.identificacao;
  const respostas = entrevista.resposta.respostas;

  function salvarPdf() {
    const detalhes = [...document.querySelectorAll<HTMLDetailsElement>(".ouvir-print-report details")];
    const detalhesAbertos = detalhes.map((item) => item.open);
    detalhes.forEach((item) => { item.open = true; });
    setImprimindo(true);
    document.body.classList.add("ouvir-print-mode");
    window.setTimeout(() => window.print(), 50);
    window.addEventListener("afterprint", () => {
      document.body.classList.remove("ouvir-print-mode");
      detalhes.forEach((item, index) => { item.open = detalhesAbertos[index] ?? false; });
      setImprimindo(false);
    }, { once: true });
  }

  async function consultarTermo() {
    setErroTermo(null);
    setCarregandoTermo(true);
    try {
      const resultado = await gerarUrlTermo({ data: { entrevistaId: entrevista.id } });
      setTermoUrl(resultado.url);
    } catch (error) {
      setErroTermo(error instanceof Error ? error.message : "Não foi possível abrir o termo.");
    } finally {
      setCarregandoTermo(false);
    }
  }

  return (
    <article className={`ouvir-print-report rounded-lg border border-border/70 bg-card p-4 sm:p-5 ${imprimindo ? "ouvir-print-target" : ""}`}>
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.15em] text-primary">Relatório de entrevista · {instrumento}</p>
          <h3 className="mt-1 text-lg font-semibold">{meta["entrevistado"] || "Entrevista sem identificação"}</h3>
          <p className="mt-1 text-sm text-muted-foreground">{entrevista.instrumento === "setor_produtivo" ? meta["municipio_sede"] : meta["municipio"]} · Núcleo {entrevista.nucleo_id} · {meta["data_entrevista"]}</p>
        </div>
        <div className="flex items-center gap-2">
          <span className="rounded-full border border-primary/20 bg-primary/5 px-3 py-1 text-xs font-semibold">{statusLabel[entrevista.status]}</span>
          <span className="ouvir-no-print"><Button type="button" variant="outline" size="sm" onClick={salvarPdf}>Salvar PDF</Button></span>
        </div>
      </header>

      <section className="mt-5">
        <h4 className="font-semibold">Identificação da entrevista</h4>
        <dl className="mt-2 grid gap-x-5 gap-y-2 sm:grid-cols-2">
          {(entrevista.instrumento === "inovadores" ? [
            ["Iniciativa ou empresa", meta["iniciativa_nome"]], ["Ano de início da iniciativa", meta["ano_inicio"]],
            ["Inovador entrevistado", meta["entrevistado"]], ["Contato", meta["contato_entrevistado"]],
            ["Cargo/função", meta["cargo_funcao"]], ["Formação (área e nível)", meta["formacao"]],
            ["Município", meta["municipio"]], ["Núcleo Territorial", entrevista.nucleo_id],
            ["Data", meta["data_entrevista"]], ["Duração", meta["duracao_minutos"] ? `${meta["duracao_minutos"]} minutos` : ""],
            ["Forma de aplicação", meta["forma_aplicacao"]], ["Houve pré-entrevista?", meta["pre_entrevista"]],
            ["Respostas complementadas depois?", meta["complementacao_posterior"]], ["Consentimento verbal", meta["consentimento_verbal"]],
            ["Consentimento para gravação", meta["consentimento_gravacao"]], ["Consentimento para fotografia", meta["consentimento_fotografia"]],
            ["Termo de consentimento", meta["termo_consentimento_nome"]], ["Complementação posterior", meta["detalhes_complementacao"]],
            ["Data da complementação", meta["data_complementacao"]], ["Meio da complementação", meta["meio_complementacao"]],
          ] : entrevista.instrumento === "instituicoes_pesquisa_inovacao" ? [
            ["Instituição", meta["instituicao_nome"]], ["Tipo de instituição", meta["instituicao_tipo"]],
            ["Município", meta["municipio"]], ["Abrangência territorial da instituição", meta["municipios_abrangencia"]],
            ["Número aproximado de cursos, programas ou linhas de pesquisa ligados a CT&I", meta["cursos_cti_aproximado"]],
            ["Respondente", meta["entrevistado"]], ["Cargo/função", meta["cargo_funcao"]],
            ["Formação (área e nível)", meta["formacao"]], ["Tempo no cargo/função", meta["tempo_cargo"]],
            ["Núcleo Territorial", entrevista.nucleo_id], ["Data", meta["data_entrevista"]],
            ["Duração", meta["duracao_minutos"] ? `${meta["duracao_minutos"]} minutos` : ""], ["Forma de aplicação", meta["forma_aplicacao"]],
            ["Houve pré-entrevista?", meta["pre_entrevista"]], ["Respostas complementadas depois?", meta["complementacao_posterior"]],
            ["Consentimento verbal", meta["consentimento_verbal"]], ["Consentimento para gravação", meta["consentimento_gravacao"]],
            ["Consentimento para fotografia", meta["consentimento_fotografia"]], ["Termo de consentimento", meta["termo_consentimento_nome"]],
            ["Complementação posterior", meta["detalhes_complementacao"]], ["Data da complementação", meta["data_complementacao"]],
            ["Meio da complementação", meta["meio_complementacao"]],
          ] : entrevista.instrumento === "setor_produtivo" ? [
            ["Entidade", meta["entidade_nome"]], ["Tipo de entidade", meta["entidade_tipo"]],
            ["Município-sede", meta["municipio_sede"]], ["Municípios de abrangência no núcleo", meta["municipios_abrangencia"]],
            ["Número aproximado de associados/empresas representadas", meta["associados_aproximado"]],
            ["Setor econômico predominante dos associados", meta["setor_predominante"]],
            ["Respondente", meta["entrevistado"]], ["Cargo/função", meta["cargo_funcao"]], ["Marcação de GPS", meta["gps"]],
            ["Formação (área e nível)", meta["formacao"]], ["Tempo no cargo/função", meta["tempo_cargo"]],
            ["Núcleo Territorial", entrevista.nucleo_id], ["Data", meta["data_entrevista"]],
            ["Duração", meta["duracao_minutos"] ? `${meta["duracao_minutos"]} minutos` : ""], ["Forma de aplicação", meta["forma_aplicacao"]],
            ["Houve pré-entrevista?", meta["pre_entrevista"]], ["Respostas complementadas depois?", meta["complementacao_posterior"]],
            ["Consentimento verbal", meta["consentimento_verbal"]], ["Consentimento para gravação", meta["consentimento_gravacao"]],
            ["Consentimento para fotografia", meta["consentimento_fotografia"]], ["Termo de consentimento", meta["termo_consentimento_nome"]],
            ["Complementação posterior", meta["detalhes_complementacao"]], ["Data da complementação", meta["data_complementacao"]],
            ["Meio da complementação", meta["meio_complementacao"]],
          ] : [
            ["Entrevistado(a)", meta["entrevistado"]], ["Cargo/função", meta["cargo_funcao"]],
            ["Secretaria ou órgão", meta["secretaria_orgao"]], ["Município", meta["municipio"]],
            ["Núcleo Territorial", entrevista.nucleo_id], ["Data", meta["data_entrevista"]],
            ["Duração", meta["duracao_minutos"] ? `${meta["duracao_minutos"]} minutos` : ""],
            ["Forma de aplicação", meta["forma_aplicacao"]],
            ["Formação", meta["formacao"]], ["Tempo no cargo/função", meta["tempo_cargo"]],
            ["Houve pré-entrevista?", meta["pre_entrevista"]], ["Respostas complementadas depois?", meta["complementacao_posterior"]],
            ["Consentimento verbal", meta["consentimento_verbal"]], ["Consentimento para gravação", meta["consentimento_gravacao"]],
            ["Consentimento para fotografia", meta["consentimento_fotografia"]],
            ["Termo de consentimento", meta["termo_consentimento_nome"]],
            ["Complementação posterior", meta["detalhes_complementacao"]], ["Data da complementação", meta["data_complementacao"]],
            ["Meio da complementação", meta["meio_complementacao"]],
          ]).map(([label, value]) => (
            <div key={label} className="min-w-0"><dt className="text-xs font-medium text-muted-foreground">{label}</dt><dd className="mt-0.5 whitespace-pre-wrap break-words text-sm">{value || "—"}</dd></div>
          ))}
        </dl>
        <div className="mt-3 rounded-md border border-border/70 p-3">
          <h5 className="text-sm font-semibold">Forma de realização</h5>
          <p className="mt-1 text-sm">{resumoResponsaveisOuvir(meta, entrevista.conector_id).forma}</p>
          <h5 className="mt-3 text-sm font-semibold">Participantes</h5>
          {resumoResponsaveisOuvir(meta, entrevista.conector_id).responsaveis.map((responsavel) => (
            <p key={responsavel} className="mt-1 text-sm text-muted-foreground">{responsavel}</p>
          ))}
        </div>
      </section>

      {blocos.map((bloco) => (
        <section key={bloco.titulo} className="mt-5">
          <h4 className="border-b border-border/60 pb-1.5 font-semibold">{bloco.titulo}</h4>
          {bloco.orientacao ? <p className="mt-2 text-sm font-medium">{bloco.orientacao}</p> : null}
          <dl className="mt-3 space-y-3">
            {bloco.perguntas.map((pergunta) => (
              <div key={pergunta.id} className="break-inside-avoid">
                <dt className="text-sm font-medium">{pergunta.numero}. {pergunta.texto}</dt>
                <dd className="mt-1 whitespace-pre-wrap break-words text-sm text-muted-foreground">{respostas[pergunta.id] || "—"}</dd>
              </div>
            ))}
          </dl>
        </section>
      ))}

      <p className="mt-5 whitespace-pre-wrap text-sm text-muted-foreground">{entrevista.instrumento === "setor_produtivo" ? fechamentoInstrumentoSetorProdutivo : entrevista.instrumento === "instituicoes_pesquisa_inovacao" ? fechamentoInstrumentoInstituicoes : entrevista.instrumento === "inovadores" ? fechamentoInstrumentoInovadores : fechamentoInstrumentoGestores}</p>

      {entrevista.historicoRespostas.some((versao) => versao.id !== entrevista.resposta.id) ? <section className="mt-6">
        <h4 className="font-semibold">Histórico de envios</h4>
        <ol className="mt-2 space-y-2">
          {entrevista.historicoRespostas.filter((versao) => versao.id !== entrevista.resposta.id).map((versao) => (
            <li key={versao.id} className="rounded-md border border-border/70 p-3">
              <details>
                <summary className="cursor-pointer text-sm font-semibold">Versão {versao.versao} · {statusLabel[versao.status]} · {new Date(versao.criado_em).toLocaleString("pt-BR")}</summary>
                <p className="mt-2 text-xs text-muted-foreground">Entrevistado(a): {versao.identificacao["entrevistado"] || "—"} · Município: {versao.identificacao[entrevista.instrumento === "setor_produtivo" ? "municipio_sede" : "municipio"] || "—"} · Data: {versao.identificacao["data_entrevista"] || "—"}</p>
                <div className="mt-2 text-xs text-muted-foreground">
                  <p>Forma de realização: {resumoResponsaveisOuvir(versao.identificacao, entrevista.conector_id).forma}</p>
                  <p className="mt-1 font-medium">Participantes</p>
                  {resumoResponsaveisOuvir(versao.identificacao, entrevista.conector_id).responsaveis.map((responsavel) => <p key={responsavel}>{responsavel}</p>)}
                </div>
                {(entrevista.instrumento === "setor_produtivo" ? blocosSetorProdutivo : entrevista.instrumento === "instituicoes_pesquisa_inovacao" ? blocosInstituicoesPesquisa : entrevista.instrumento === "inovadores" ? blocosInovadores : blocosGestoresPublicos).map((bloco) => <section key={bloco.titulo} className="mt-3">
                  <h5 className="text-sm font-semibold">{bloco.titulo}</h5>
                  <dl className="mt-2 space-y-2">{bloco.perguntas.map((pergunta) => <div key={pergunta.id}>
                    <dt className="text-xs font-medium">{pergunta.numero}. {pergunta.texto}</dt>
                    <dd className="mt-0.5 whitespace-pre-wrap break-words text-xs text-muted-foreground">{versao.respostas[pergunta.id] || "—"}</dd>
                  </div>)}</dl>
                </section>)}
                <section className="mt-4 border-t border-border/60 pt-3">
                  <h5 className="text-sm font-semibold">Caderno de Campo · versão {versao.versao}</h5>
                  <p className="mt-1 whitespace-pre-wrap break-words text-sm text-muted-foreground">{versao.caderno_campo || "—"}</p>
                </section>
              </details>
            </li>
          ))}
        </ol>
      </section> : null}

      <section className="mt-6">
        <h4 className="font-semibold">Histórico de avaliação</h4>
        {entrevista.avaliacoes.length ? (
          <ol className="mt-2 space-y-2">
            {entrevista.avaliacoes.map((avaliacao) => (
              <li key={avaliacao.id} className="rounded-md bg-surface p-3 text-sm">
                <p className="font-medium">{avaliacao.decisao === "aprovada" ? "Aprovada" : "Ajustes solicitados"} · {new Date(avaliacao.avaliado_em).toLocaleString("pt-BR")}</p>
                <p className="mt-1 text-xs text-muted-foreground">Avaliador: {avaliacao.avaliador_nome} · {avaliacao.avaliador_id}</p>
                <p className="mt-1 whitespace-pre-wrap break-words text-muted-foreground">{avaliacao.justificativa || "Sem justificativa adicional."}</p>
              </li>
            ))}
          </ol>
        ) : <p className="mt-2 text-sm text-muted-foreground">Ainda não há avaliações registradas.</p>}
      </section>
      <div className="ouvir-no-print mt-4 flex flex-wrap items-center gap-2">
        {termoUrl ? <a className="text-sm font-semibold text-primary underline" href={termoUrl} target="_blank" rel="noreferrer">Abrir termo de consentimento</a> : <Button type="button" variant="outline" size="sm" onClick={() => void consultarTermo()} disabled={carregandoTermo}>{carregandoTermo ? "Carregando termo…" : "Consultar termo de consentimento"}</Button>}
        {erroTermo ? <p role="alert" className="text-sm text-destructive">{erroTermo}</p> : null}
      </div>

      <section className="mt-6 break-inside-avoid border-t-2 border-primary/25 pt-4">
        <h4 className="text-base font-semibold">Caderno de Campo</h4>
        <p className="mt-2 min-h-8 whitespace-pre-wrap break-words text-sm text-muted-foreground">{entrevista.resposta.caderno_campo || "—"}</p>
      </section>
      <EvidenciasEntrevistaOuvirSomenteLeitura entrevistaId={entrevista.id} />
    </article>
  );
}
