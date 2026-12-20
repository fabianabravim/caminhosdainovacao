import { useEffect, useRef, useState } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { QuestionarioFluxo } from "@/components/jornada/QuestionarioFluxo";
import { Dialog, DialogOverlay, DialogPortal } from "@/components/ui/dialog";
import { useMeuNucleo, type ResultadoRegistro } from "@/context/meuNucleoBase";
import { municipiosES } from "@/lib/municipiosES";
import { useEvidenciasFotograficas } from "@/hooks/use-evidencias-fotograficas";
import { EvidenciasFotograficas } from "@/components/jornada/EvidenciasFotograficas";
import { DetalhesParticipantesAtividade, ParticipantesAtividade } from "@/components/jornada/ParticipantesAtividade";
import { conhecidosParticipantesDeRegistro, erroParticipantes, idsDaSelecao, selecaoInicial, selecaoParticipantesDeRegistro, type SelecaoParticipantes } from "@/lib/participantesAtividade";
import type { AtividadeRegistrada } from "@/types";
import { missaoTerritorialMap } from "@/data/missoes.config";
import {
  atoresLiderancaLacuna, atoresOportunidade, atoresResponsaveisLacuna, apoiosOportunidade, contextoLacunas,
  areasOportunidade, atividadesOportunidade, dimensoesLacuna, estagiosOportunidade,
  grausNovidadeOportunidade, impactosNegativosLacuna, impactosOportunidade, necessidadesOportunidade,
  parceriasOportunidade, perguntasLacuna, perguntasOportunidade, recortesTerritoriaisLacuna,
  setoresLacuna, tiposInovacaoOportunidade, validarRespostasMapeamento,
  missaoMapeamentoLacunasId, missaoMapeamentoOportunidadesId,
  type RespostasMapeamento, type TipoMapeamentoOportunidadesLacunas,
} from "@/data/mapeamentoOportunidadesLacunas";

const classeDialog = "panel fixed left-1/2 top-1/2 z-50 max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-3xl -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-xl p-4 shadow-xl sm:p-6";
const classeDialogInicial = "fixed left-1/2 top-1/2 z-50 max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-3xl -translate-x-1/2 -translate-y-1/2 overflow-y-auto p-0";
const campo = "mt-1 min-h-11 w-full rounded-md border border-border bg-surface px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary";
const label = "block text-sm font-medium";
const respostaVazia: RespostasMapeamento = {};

function CampoTexto({ id, labelTexto, valor, alterar, longo = false, requerido = false }: { id: string; labelTexto: string; valor: string; alterar: (valor: string) => void; longo?: boolean; requerido?: boolean }) {
  const Tag = longo ? "textarea" : "input";
  return <label className={label} htmlFor={id}>{labelTexto}{requerido ? " *" : ""}<Tag id={id} className={campo} rows={longo ? 4 : undefined} value={valor} required={requerido} maxLength={10000} onChange={(evento) => alterar(evento.target.value)} /></label>;
}

function Opcoes({ id, titulo, opcoes, valor, alterar, multipla = false }: { id: string; titulo: string; opcoes: readonly string[]; valor: string | string[]; alterar: (valor: string | string[]) => void; multipla?: boolean }) {
  const selecionadas = Array.isArray(valor) ? valor : [];
  return <fieldset className="space-y-2"><legend className={label}>{titulo}</legend><div className="grid gap-2 sm:grid-cols-2">
    {opcoes.map((opcao, indice) => {
      const checked = multipla ? selecionadas.includes(opcao) : valor === opcao;
      return <label key={opcao} className="flex min-h-11 items-start gap-2 rounded-md border border-border/70 bg-surface/50 p-2.5 text-sm">
        <input id={`${id}-${indice}`} type={multipla ? "checkbox" : "radio"} name={id} className="mt-0.5 accent-primary" checked={checked} onChange={() => {
          if (!multipla) alterar(opcao);
          else alterar(checked ? selecionadas.filter((item) => item !== opcao) : [...selecionadas, opcao]);
        }} />
        <span>{opcao}</span>
      </label>;
    })}
  </div></fieldset>;
}

function valorTexto(respostas: RespostasMapeamento, id: string) { return typeof respostas[id] === "string" ? respostas[id] as string : ""; }
function valorLista(respostas: RespostasMapeamento, id: string) { return Array.isArray(respostas[id]) ? respostas[id] as string[] : []; }

export function FormularioMapeamentoOportunidadesLacunas({ missaoId, rascunho, origem, onClose, apresentarComoPagina = false }: {
  missaoId: string; rascunho?: AtividadeRegistrada; origem: HTMLElement | null; onClose: () => void; apresentarComoPagina?: boolean;
}) {
  const tipo: TipoMapeamentoOportunidadesLacunas = missaoId === missaoMapeamentoLacunasId ? "lacunas" : "oportunidades";
  const titulo = tipo === "oportunidades" ? "Mapeamento de Oportunidades" : "Mapeamento de Lacunas";
  const perguntas = tipo === "oportunidades" ? perguntasOportunidade : perguntasLacuna;
  const { perfil, registrarAtividade } = useMeuNucleo();
  const [respostas, setRespostas] = useState<RespostasMapeamento>(() => ({
    ...(rascunho?.dadosEspecificos ?? respostaVazia),
    cadernoCampo: rascunho?.dadosEspecificos?.["cadernoCampo"] ?? "",
  }));
  const [resultado, setResultado] = useState<ResultadoRegistro | null>(null);
  const [etapa, setEtapa] = useState(rascunho ? 0 : -1);
  const [erro, setErro] = useState("");
  const [participantes, setParticipantes] = useState<SelecaoParticipantes>(() => rascunho
    ? selecaoParticipantesDeRegistro(rascunho.formaRealizacao, rascunho.participantesIdentificacao, rascunho.conectorParticipanteId, rascunho.participantesAdicionaisIds, perfil.userId)
    : selecaoInicial);
  const [participantesConhecidos] = useState(() => conhecidosParticipantesDeRegistro(rascunho?.participantesIdentificacao));
  const [erroParticipacao, setErroParticipacao] = useState<string>();
  const [ocupado, setOcupado] = useState(false);
  const [descartar, setDescartar] = useState(false);
  const [carregandoFotos, setCarregandoFotos] = useState(Boolean(rascunho?.evidenciasIds?.length));
  const [falhaFotos, setFalhaFotos] = useState(false);
  const fotos = useEvidenciasFotograficas();
  const inicial = useRef(JSON.stringify({
    ...(rascunho?.dadosEspecificos ?? respostaVazia),
    cadernoCampo: rascunho?.dadosEspecificos?.["cadernoCampo"] ?? "",
  }));
  const fecharAoSair = useRef(onClose);
  const idTitulo = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (!rascunho?.evidenciasIds?.length) return;
    void fotos.restaurar(rascunho.evidenciasIds).catch(() => setFalhaFotos(true)).finally(() => setCarregandoFotos(false));
  }, [rascunho, fotos.restaurar]);
  useEffect(() => { if (resultado) idTitulo.current?.focus(); }, [resultado]);

  const alterar = (id: string, valor: string | string[]) => setRespostas((atuais) => {
    if (id === "setores_transversal" && String(valor).startsWith("Não")) {
      const restantes = { ...atuais };
      delete restantes["setores"];
      delete restantes["setores_outro"];
      return { ...restantes, setores_transversal: valor };
    }
    return { ...atuais, [id]: valor };
  });
  const fechar = () => {
    if (!resultado && (JSON.stringify(respostas) !== inicial.current || fotos.fotos.length > 0)) {
      fecharAoSair.current = onClose;
      setDescartar(true);
    } else onClose();
  };
  const informante = valorTexto(respostas, "informante");
  const submissao = async (evento: React.FormEvent<HTMLFormElement>) => {
    evento.preventDefault();
    if (ocupado || carregandoFotos || falhaFotos) return;
    const salvarRascunho = (evento.nativeEvent as SubmitEvent).submitter instanceof HTMLButtonElement && (evento.nativeEvent as SubmitEvent).submitter?.getAttribute("value") === "rascunho";
    const problema = validarRespostasMapeamento(tipo, respostas);
    if (problema && !salvarRascunho) { setErro(problema); return; }
    const cadernoValido = salvarRascunho || Boolean(valorTexto(respostas, "cadernoCampo").trim());
    const fotosValidas = fotos.validar(!salvarRascunho, false, !salvarRascunho);
    if (!cadernoValido) setErro("Preencha Observações Finais (Caderno de Campo) antes de salvar o registro.");
    const problemaParticipacao = erroParticipantes(participantes, perfil.userId);
    setErroParticipacao(problemaParticipacao);
    if (problemaParticipacao) return;
    if (!cadernoValido || !fotosValidas) return;
    setErro(""); setOcupado(true);
    try {
      const descricao = valorTexto(respostas, tipo === "oportunidades" ? "descricao" : "descricao");
      const localizadores = tipo === "oportunidades" ? valorLista(respostas, "atores") : valorLista(respostas, "atores_responsaveis");
      const resultadoDescritivo = tipo === "oportunidades" ? valorLista(respostas, "impactos").join("; ") : valorTexto(respostas, "acao");
      const municipio = tipo === "oportunidades" ? valorTexto(respostas, "municipio") : "";
      const salvo = await registrarAtividade({
        tipoId: tipo === "oportunidades" ? "mapeamento_oportunidades" : "mapeamento_lacunas", missaoId, dadosEspecificos: respostas,
        data: rascunho?.data || new Date().toISOString().slice(0, 10), municipio, local: "",
        titulo: `${titulo}: ${descricao.trim().slice(0, 450) || "rascunho"}`,
        descricao, atores: localizadores.join("; "), resultados: resultadoDescritivo,
        observacoes: valorTexto(respostas, "cadernoCampo"), localizacao: "",
        evidenciasIds: await fotos.enviar(), origemDadosSecundarios: false,
        formaRealizacao: participantes.forma || null,
        conectorParticipanteId: participantes.forma === "dupla" ? idsDaSelecao(participantes)[0] ?? null : null,
        participantesAdicionaisIds: participantes.forma === "dupla" ? idsDaSelecao(participantes).slice(1) : [],
      }, { rascunho: salvarRascunho, id: rascunho?.id });
      if (salvo) setResultado(salvo);
    } catch (falha) { setErro(falha instanceof Error ? falha.message : "Não foi possível salvar o mapeamento."); }
    finally { setOcupado(false); }
  };

  const formulario = resultado ? <div className="mt-5 space-y-4"><p>O registro está associado à sua conta e pode ser acompanhado em Minhas atividades.</p><Button onClick={onClose}>Concluir</Button></div> : <form noValidate className={etapa < 0 ? undefined : "mt-5"} onSubmit={(evento) => void submissao(evento)}>
          <QuestionarioFluxo titulo={titulo} descricao={tipo === "oportunidades" ? "Identifique oportunidades de inovação, atores, maturidade e necessidades de apoio." : "Identifique e qualifique lacunas que limitam a inovação."} instrucoes={<>{tipo === "lacunas" ? <div className="space-y-2 rounded-lg bg-muted/40 p-3 text-sm"><p><strong>Objetivo:</strong> {contextoLacunas.objetivo}</p><p>{contextoLacunas.orientacao}</p></div> : <p>Registre as informações da oportunidade, os atores envolvidos e as necessidades de apoio.</p>}</>} pontosXp={missaoTerritorialMap[missaoId]?.pontuacao ?? 0} etapas={["Informante", "Questionário", "Observações e evidências"]} etapa={Math.max(0, etapa)} iniciado={etapa >= 0} aoIniciar={() => setEtapa(0)} aoSelecionarEtapa={setEtapa} aoVoltar={fechar} acaoRascunho={<Button type="submit" name="acao" value="rascunho" variant="outline" disabled={ocupado || carregandoFotos || falhaFotos}>Salvar rascunho</Button>} acaoFinal={<Button type="submit" disabled={ocupado || carregandoFotos || falhaFotos}>{ocupado ? "Enviando…" : "Enviar para revisão"}</Button>} textoFinalizar="Enviar para revisão" ocupado={ocupado || carregandoFotos || falhaFotos}>
          {etapa === 0 ? <fieldset className="space-y-3 rounded-lg border border-border p-3"><legend className="px-1 text-sm font-semibold">{perguntas[0]?.texto ?? perguntas[0]?.id}</legend>
              <Opcoes id="informante" titulo="A informação foi trazida ao projeto por algum inovador?" opcoes={["Sim", "Não"]} valor={informante === "sim" ? "Sim" : informante === "nao" ? "Não" : ""} alterar={(valor) => alterar("informante", valor === "Sim" ? "sim" : "nao")} />
              {informante === "sim" ? <div className="grid gap-3 sm:grid-cols-2"><CampoTexto id="informante-nome" labelTexto="Nome do inovador" valor={valorTexto(respostas, "informante_nome")} alterar={(valor) => alterar("informante_nome", valor)} requerido /><CampoTexto id="informante-instituicao" labelTexto="Instituição (se houver)" valor={valorTexto(respostas, "informante_instituicao")} alterar={(valor) => alterar("informante_instituicao", valor)} /><CampoTexto id="informante-contato" labelTexto="Contato" valor={valorTexto(respostas, "informante_contato")} alterar={(valor) => alterar("informante_contato", valor)} requerido /></div> : null}
          </fieldset> : null}
            {etapa === 1 ? <>{tipo === "oportunidades" ? <>
              <Opcoes id="area" titulo={perguntas[1].texto} opcoes={areasOportunidade} valor={valorTexto(respostas, "area")} alterar={(valor) => alterar("area", valor)} />
              {valorTexto(respostas, "area") === "Outro (especifique)" ? <CampoTexto id="area-outro" labelTexto="Especifique a área" valor={valorTexto(respostas, "area_outro")} alterar={(valor) => alterar("area_outro", valor)} requerido /> : null}
              <label className={label} htmlFor="municipio">{perguntas[2].texto}<select id="municipio" className={campo} value={valorTexto(respostas, "municipio")} onChange={(evento) => alterar("municipio", evento.target.value)}><option value="">Selecione um município</option>{municipiosES.map((item) => <option key={item.nome} value={item.nome}>{item.nome}</option>)}</select></label>
              <CampoTexto id="descricao-oportunidade" labelTexto={`${perguntas[3].texto} O que é? Qual problema ou demanda ela resolve? Por que agora é uma oportunidade?`} valor={valorTexto(respostas, "descricao")} alterar={(valor) => alterar("descricao", valor)} longo requerido />
              <Opcoes id="tipo-inovacao" titulo={perguntas[4].texto} opcoes={tiposInovacaoOportunidade} valor={valorTexto(respostas, "tipo")} alterar={(valor) => alterar("tipo", valor)} />
              <Opcoes id="novidade" titulo={perguntas[5].texto} opcoes={grausNovidadeOportunidade} valor={valorTexto(respostas, "novidade")} alterar={(valor) => alterar("novidade", valor)} />
              <Opcoes id="estagio" titulo={perguntas[6].texto} opcoes={estagiosOportunidade} valor={valorTexto(respostas, "estagio")} alterar={(valor) => alterar("estagio", valor)} />
              <Opcoes id="atividades" titulo={perguntas[7].texto} opcoes={atividadesOportunidade} valor={valorLista(respostas, "atividades")} alterar={(valor) => alterar("atividades", valor)} multipla />
              {valorLista(respostas, "atividades").includes("Outra (especifique)") ? <CampoTexto id="atividades-outro" labelTexto="Especifique outra atividade realizada" valor={valorTexto(respostas, "atividades_outro")} alterar={(valor) => alterar("atividades_outro", valor)} requerido /> : null}
              <Opcoes id="atores" titulo={perguntas[8].texto} opcoes={atoresOportunidade} valor={valorLista(respostas, "atores")} alterar={(valor) => alterar("atores", valor)} multipla />
              {valorLista(respostas, "atores").includes("Outro (especifique)") ? <CampoTexto id="atores-outro" labelTexto="Especifique outro ator" valor={valorTexto(respostas, "atores_outro")} alterar={(valor) => alterar("atores_outro", valor)} /> : null}
              <Opcoes id="parceria" titulo={perguntas[9].texto} opcoes={parceriasOportunidade} valor={valorTexto(respostas, "parceria")} alterar={(valor) => alterar("parceria", valor)} />
              <Opcoes id="apoios" titulo={perguntas[10].texto} opcoes={apoiosOportunidade} valor={valorLista(respostas, "apoios")} alterar={(valor) => alterar("apoios", valor)} multipla />
              {valorLista(respostas, "apoios").includes("Outra (especifique)") ? <CampoTexto id="apoios-outro" labelTexto="Especifique outra instituição ou programa" valor={valorTexto(respostas, "apoios_outro")} alterar={(valor) => alterar("apoios_outro", valor)} requerido /> : null}
              <Opcoes id="necessidade" titulo={perguntas[11].texto} opcoes={necessidadesOportunidade} valor={valorTexto(respostas, "necessidade")} alterar={(valor) => alterar("necessidade", valor)} />
              <Opcoes id="impactos" titulo={perguntas[12]?.texto ?? "Qual o potencial de impacto desta oportunidade para o estado do ES?"} opcoes={impactosOportunidade} valor={valorLista(respostas, "impactos")} alterar={(valor) => alterar("impactos", valor)} multipla />
              {valorLista(respostas, "impactos").includes("Outro") ? <CampoTexto id="impacto-outro" labelTexto="Especifique outro impacto" valor={valorTexto(respostas, "impacto_outro")} alterar={(valor) => alterar("impacto_outro", valor)} /> : null}
            </> : <>
              <CampoTexto id="descricao-lacuna" labelTexto={`${perguntas[1].texto} ${contextoLacunas.dicaDescricao}`} valor={valorTexto(respostas, "descricao")} alterar={(valor) => alterar("descricao", valor)} longo requerido />
              <Opcoes id="dimensao" titulo={perguntas[2].texto} opcoes={dimensoesLacuna} valor={valorTexto(respostas, "dimensao")} alterar={(valor) => alterar("dimensao", valor)} />
              <Opcoes id="territorio" titulo={perguntas[3].texto} opcoes={recortesTerritoriaisLacuna} valor={valorTexto(respostas, "territorio")} alterar={(valor) => alterar("territorio", valor)} />
              {valorTexto(respostas, "territorio") === recortesTerritoriaisLacuna[3] ? <CampoTexto id="territorio-especificacao" labelTexto="Informe o município ou região" valor={valorTexto(respostas, "territorio_especificacao")} alterar={(valor) => alterar("territorio_especificacao", valor)} requerido /> : null}
              <Opcoes id="setores-transversal" titulo={perguntas[4].texto} opcoes={["Não, é transversal a todos os setores.", "Sim, afeta mais intensamente os seguintes setores:"]} valor={valorTexto(respostas, "setores_transversal")} alterar={(valor) => alterar("setores_transversal", valor)} />
              {valorTexto(respostas, "setores_transversal").startsWith("Sim") ? <><Opcoes id="setores" titulo="Setores afetados" opcoes={setoresLacuna} valor={valorLista(respostas, "setores")} alterar={(valor) => alterar("setores", valor)} multipla />{valorLista(respostas, "setores").includes("Outro") ? <CampoTexto id="setores-outro" labelTexto="Especifique outro setor" valor={valorTexto(respostas, "setores_outro")} alterar={(valor) => alterar("setores_outro", valor)} /> : null}</> : null}
              <Opcoes id="atores-responsaveis" titulo={perguntas[5].texto} opcoes={atoresResponsaveisLacuna} valor={valorLista(respostas, "atores_responsaveis")} alterar={(valor) => alterar("atores_responsaveis", valor)} multipla />
              {valorLista(respostas, "atores_responsaveis").includes("Outro") ? <CampoTexto id="atores-responsaveis-outro" labelTexto="Especifique outro ator responsável" valor={valorTexto(respostas, "atores_responsaveis_outro")} alterar={(valor) => alterar("atores_responsaveis_outro", valor)} requerido /> : null}
              <Opcoes id="atores-lideranca" titulo={perguntas[6].texto} opcoes={atoresLiderancaLacuna} valor={valorLista(respostas, "atores_lideranca")} alterar={(valor) => alterar("atores_lideranca", valor)} multipla />
              {valorLista(respostas, "atores_lideranca").includes("Outro") ? <CampoTexto id="atores-lideranca-outro" labelTexto="Especifique outro ator para liderar a solução" valor={valorTexto(respostas, "atores_lideranca_outro")} alterar={(valor) => alterar("atores_lideranca_outro", valor)} requerido /> : null}
              <Opcoes id="impacto" titulo={perguntas[7].texto} opcoes={impactosNegativosLacuna} valor={valorTexto(respostas, "impacto")} alterar={(valor) => alterar("impacto", valor)} />
              {valorTexto(respostas, "impacto") === "Outro" ? <CampoTexto id="impacto-outro" labelTexto="Especifique outro impacto" valor={valorTexto(respostas, "impacto_outro")} alterar={(valor) => alterar("impacto_outro", valor)} /> : null}
              <CampoTexto id="acao" labelTexto={perguntas[8].texto} valor={valorTexto(respostas, "acao")} alterar={(valor) => alterar("acao", valor)} longo requerido />
              <CampoTexto id="iniciativas" labelTexto={perguntas[9].texto} valor={valorTexto(respostas, "iniciativas")} alterar={(valor) => alterar("iniciativas", valor)} longo requerido />
              <CampoTexto id="beneficio" labelTexto={perguntas[10].texto} valor={valorTexto(respostas, "beneficio")} alterar={(valor) => alterar("beneficio", valor)} longo requerido />
            </>}</> : null}
            {etapa === 2 ? <>
            <CampoTexto id="informacoes" labelTexto={perguntas.at(-1)!.texto} valor={valorTexto(respostas, "informacoes")} alterar={(valor) => alterar("informacoes", valor)} longo />
            <CampoTexto id="caderno-campo" labelTexto="Observações Finais (Caderno de Campo)" valor={valorTexto(respostas, "cadernoCampo")} alterar={(valor) => alterar("cadernoCampo", valor)} longo requerido />
            <ParticipantesAtividade valor={participantes} participantesConhecidos={participantesConhecidos} responsavelId={perfil.userId} aoAlterar={(valor) => { setParticipantes(valor); setErroParticipacao(undefined); }} ocupado={ocupado} erro={erroParticipacao} />
            <EvidenciasFotograficas fotos={fotos.fotos} aoAlterar={fotos.alterar} ocupado={ocupado || carregandoFotos || falhaFotos} progresso={fotos.progresso} erro={fotos.erro} />
            {falhaFotos ? <p role="alert" className="text-sm text-destructive">Não foi possível recuperar as evidências deste rascunho.</p> : null}
            </> : null}
            {erro ? <p role="alert" className="text-sm text-destructive">{erro}</p> : null}
          </QuestionarioFluxo>
          </form>;
  return <>
    {apresentarComoPagina ? formulario : <Dialog open onOpenChange={(aberto) => { if (!aberto) fechar(); }}>
      <DialogPortal><DialogOverlay className="bg-brand-dark/40" />
        <DialogPrimitive.Content className={etapa < 0 ? classeDialogInicial : classeDialog} onOpenAutoFocus={(evento) => { evento.preventDefault(); idTitulo.current?.focus(); }} onCloseAutoFocus={(evento) => { evento.preventDefault(); origem?.focus(); }} onEscapeKeyDown={(evento) => { evento.preventDefault(); fechar(); }}>
          <DialogPrimitive.Title ref={idTitulo} tabIndex={-1} className="sr-only">{resultado ? (resultado.atividade.status === "rascunho" ? "Rascunho salvo" : "Mapeamento enviado") : titulo}</DialogPrimitive.Title>
          <DialogPrimitive.Description className="sr-only">{resultado ? `Situação: ${resultado.atividade.status === "rascunho" ? "Rascunho" : "Em validação"}.` : tipo === "oportunidades" ? "Identifique oportunidades de inovação, atores, maturidade e necessidades de apoio no Espírito Santo." : "Identifique e qualifique lacunas que limitam a inovação no Espírito Santo."}</DialogPrimitive.Description>
          {formulario}
        </DialogPrimitive.Content>
      </DialogPortal>
    </Dialog>}
    <AlertDialog open={descartar} onOpenChange={setDescartar}><AlertDialogContent><AlertDialogTitle>Descartar preenchimento?</AlertDialogTitle><AlertDialogDescription>As respostas ainda não salvas serão perdidas.</AlertDialogDescription><div className="flex justify-end gap-2"><AlertDialogCancel>Continuar preenchendo</AlertDialogCancel><AlertDialogAction onClick={() => fecharAoSair.current()}>Descartar</AlertDialogAction></div></AlertDialogContent></AlertDialog>
  </>;
}

export function RespostasMapeamentoOportunidadesLacunas({ atividade }: { atividade: AtividadeRegistrada }) {
  const respostas = atividade.dadosEspecificos ?? {};
  const id = atividade.missaoId;
  const perguntas = id === missaoMapeamentoLacunasId ? perguntasLacuna : id === missaoMapeamentoOportunidadesId ? perguntasOportunidade : [];
  if (!perguntas.length) return null;
  const imprimir = (valor: string | string[] | undefined) => Array.isArray(valor) ? valor.join("; ") : valor === "sim" ? "Sim" : valor === "nao" ? "Não" : valor || "—";
  const complementos: Record<string, string> = {
    informante_nome: "Nome do inovador", informante_instituicao: "Instituição do inovador", informante_contato: "Contato do inovador",
    area_outro: "Outra área econômica", atores_outro: "Outro ator essencial", impacto_outro: "Outro impacto",
    atividades_outro: "Outra atividade realizada", apoios_outro: "Outra instituição ou programa de apoio",
    atores_responsaveis_outro: "Outro ator responsável", atores_lideranca_outro: "Outro ator para liderar a solução",
    territorio_especificacao: "Município ou região especificada", setores_transversal: "Abrangência setorial", setores: "Setores afetados", setores_outro: "Outro setor",
  };
  return <section className="col-span-full mt-3 border-t border-border pt-3"><h5 className="font-semibold">{id === missaoMapeamentoLacunasId ? "Respostas — Mapeamento de Lacunas" : "Respostas — Mapeamento de Oportunidades"}</h5><dl className="mt-2 space-y-2">{perguntas.map((pergunta) => <div key={pergunta.id}><dt className="text-xs font-semibold text-muted-foreground">{pergunta.texto}</dt><dd className="whitespace-pre-wrap break-words text-sm">{imprimir(respostas[pergunta.id])}</dd></div>)}{Object.entries(complementos).filter(([chave]) => respostas[chave] !== undefined).map(([chave, rotulo]) => <div key={chave}><dt className="text-xs font-semibold text-muted-foreground">{rotulo}</dt><dd className="whitespace-pre-wrap break-words text-sm">{imprimir(respostas[chave])}</dd></div>)}</dl><DetalhesParticipantesAtividade forma={atividade.formaRealizacao} identificacao={atividade.participantesIdentificacao} /></section>;
}
