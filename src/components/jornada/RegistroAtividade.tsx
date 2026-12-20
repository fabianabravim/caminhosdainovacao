import { useCallback, useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { Dialog, DialogPortal, DialogOverlay } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogContent, AlertDialogTitle, AlertDialogDescription, AlertDialogCancel, AlertDialogAction } from "@/components/ui/alert-dialog";
import { criarEnvioUnico, errosFormulario, formularioAlterado, vinculoRegistro, type ErrosFormulario, type FormularioAtividade } from "./registroAtividadeFormulario";
import { ArrowLeft, Building2, Check, FileText, Handshake, Link as LinkIcon, Plus, X, type LucideIcon } from "lucide-react";
import { useNavigate } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { missoesComTipoAtividadeInterno, tipoAtividadeMap, tiposAtividadeParaPerfil, tipoAtividadePorFonte } from "@/data/atividades.config";
import { AjudaInovacao } from "@/components/jornada/AjudaInovacao";
import { useMeuNucleo, type ResultadoRegistro } from "@/context/meuNucleoBase";
import { missaoTerritorialMap } from "@/data/missoes.config";
import { apresentacaoDoMovimento } from "@/data/missoes.apresentacao";
import { missaoSuporteId } from "@/data/mapeamentoSuporte";
import { missaoMapeamentoLacunasId, missaoMapeamentoOportunidadesId } from "@/data/mapeamentoOportunidadesLacunas";
import { missaoArticulacoesRealizadasId } from "@/data/articulacoesRealizadas";
import { movimentosApresentacao } from "@/data/movimentos.apresentacao";
import type { MovimentoId } from "@/data/movimentos";
import { ConsultarEvidenciasFotograficas, EvidenciasFotograficas } from "./EvidenciasFotograficas";
import { FormularioMapeamentoOportunidadesLacunas } from "./FormularioMapeamentoOportunidadesLacunas";
import { FormularioArticulacoesRealizadas } from "./FormularioArticulacoesRealizadas";
import { useEvidenciasFotograficas } from "@/hooks/use-evidencias-fotograficas";
import { DetalhesParticipantesAtividade, ParticipantesAtividade } from "./ParticipantesAtividade";
import { conhecidosParticipantesDeRegistro, erroParticipantes, idsDaSelecao, selecaoInicial, selecaoParticipantesDeRegistro, type SelecaoParticipantes } from "@/lib/participantesAtividade";
import {
  RegistroAtividadeContext as Ctx,
  useRegistroAtividade,
  type PresetRegistroAtividade as Preset,
} from "@/components/jornada/registroAtividadeBase";

// O hook e o contexto vivem em `registroAtividadeBase.ts` para este arquivo
// exportar apenas componentes — compatível com Fast Refresh.

const classeDialogRegistro = "panel fixed left-1/2 top-1/2 z-50 max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] min-w-0 max-w-[640px] -translate-x-1/2 -translate-y-1/2 overflow-x-hidden overflow-y-auto overscroll-contain rounded-xl p-4 shadow-xl sm:p-6 lg:p-8";
const classeSobreposicaoRegistro = "bg-brand-dark/40 backdrop-filter-none";
const missoesArticularDescontinuadas = new Set([
  "con-articulacao",
  "con-conexao-atores",
  "con-outro-nucleo",
  "tra-mobilizar",
]);
const missoesTraduzirSubstituidas = new Set([
  "des-vocacao",
  "tra-oficina",
  "tra-resultado",
]);
const missoesSemNovosRegistros = new Set([
  ...missoesArticularDescontinuadas,
  ...missoesTraduzirSubstituidas,
]);
function missaoDeCadastroValida(missaoId?: string) {
  return Boolean(missaoId && !missoesSemNovosRegistros.has(missaoId)
    && (missaoId === "exp-ambiente" || missaoId === missaoSuporteId || missaoTerritorialMap[missaoId]));
}
function missaoHistoricaValida(missaoId?: string) {
  return Boolean(missaoId && missaoTerritorialMap[missaoId]);
}

/**
 * Porta de entrada única do trabalho real: um só sistema de registro de
 * atividade, usado pelo CTA principal e pelos CTAs contextuais das missões.
 */
export function RegistroAtividadeProvider({ children }: { children: ReactNode }) {
  const { perfil } = useMeuNucleo();
  const [preset, setPreset] = useState<Preset | null>(null);
  const [selecao, setSelecao] = useState<MovimentoId | "movimentos" | null>(null);
  const origem = useRef<HTMLElement | null>(null);
  const navigate = useNavigate();
  const guardarOrigem = useCallback(() => {
    origem.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  }, []);
  const abrir = useCallback((p?: Preset) => {
    const missaoId = p?.rascunho?.missaoId ?? p?.missaoId;
    if (!p?.rascunho && missaoId && missoesSemNovosRegistros.has(missaoId)) return;
    const cadastroPermitido = p?.rascunho ? missaoHistoricaValida(missaoId) : missaoDeCadastroValida(missaoId);
    if (perfil.perfil === "CONECTOR" && !cadastroPermitido) return;
    // Lacunas e Articulações Realizadas abrem em página própria, inclusive para retomar rascunho ou ajustes.
    const rotaPagina = missaoId === missaoMapeamentoLacunasId ? "/mapeamento-lacunas" as const
      : missaoId === missaoArticulacoesRealizadasId ? "/articulacoes-realizadas" as const : undefined;
    if (rotaPagina) {
      setSelecao(null);
      setPreset(null);
      if (p?.rascunho) void navigate({ to: rotaPagina, search: { id: p.rascunho.id } });
      else if (rotaPagina === "/articulacoes-realizadas") void navigate({ to: rotaPagina, search: { cadastro: "novo" }, state: { origemRegistroMissao: missaoArticulacoesRealizadasId } });
      else void navigate({ to: rotaPagina, search: {}, state: { origemRegistroMissao: missaoMapeamentoLacunasId } });
      return;
    }
    guardarOrigem();
    setSelecao(p ? null : "movimentos");
    setPreset(p ?? null);
  }, [guardarOrigem, navigate, perfil.perfil]);
  const iniciarFormulario = useCallback((missaoId?: string, dadosSecundarios = false) => {
    if (missaoId && missoesSemNovosRegistros.has(missaoId)) return;
    if (dadosSecundarios && !missaoId) return;
    if (missaoId === "exp-ambiente") {
      setSelecao(null);
      void navigate({ to: "/mapeamento-ambiente", search: { cadastro: "novo" }, state: { origemRegistroMissao: missaoId } });
      return;
    }
    if (missaoId === missaoSuporteId) {
      setSelecao(null);
      void navigate({ to: "/mapeamento-suporte", search: { cadastro: "novo" }, state: { origemRegistroMissao: missaoId } });
      return;
    }
    if (missaoId === missaoMapeamentoOportunidadesId) {
      setSelecao(null);
      void navigate({ to: "/mapeamento-oportunidades", state: { origemRegistroMissao: missaoId } });
      return;
    }
    if (missaoId === missaoMapeamentoLacunasId) {
      setSelecao(null);
      void navigate({ to: "/mapeamento-lacunas", search: {}, state: { origemRegistroMissao: missaoId } });
      return;
    }
    if (missaoId === missaoArticulacoesRealizadasId) {
      setSelecao(null);
      void navigate({ to: "/articulacoes-realizadas", search: { cadastro: "novo" }, state: { origemRegistroMissao: missaoId } });
      return;
    }
    const missao = missaoId ? missaoTerritorialMap[missaoId] : undefined;
    setPreset({ dadosSecundarios, ...(missao ? { missaoId: missao.id, tipoId: tipoAtividadePorFonte(missao.fonteProgresso)?.id } : {}) });
  }, [navigate]);
  const abrirMissao = useCallback((missaoId?: string, dadosSecundarios?: boolean) => {
    if (dadosSecundarios && !missaoId) return;
    if (perfil.perfil === "CONECTOR" && !missaoDeCadastroValida(missaoId)) return;
    guardarOrigem();
    setSelecao(null);
    iniciarFormulario(missaoId, dadosSecundarios);
  }, [guardarOrigem, iniciarFormulario, perfil.perfil]);
  const value = useMemo(() => ({ abrir, abrirMissao }), [abrir, abrirMissao]);
  const fechar = () => {
    setPreset(null);
    setSelecao(null);
  };

  return (
    <Ctx.Provider value={value}>
      {children}
      {preset ? (
        preset.rascunho?.missaoId === "tra-articulacoes-realizadas" || preset.missaoId === "tra-articulacoes-realizadas"
          ? <FormularioArticulacoesRealizadas {...(preset.rascunho ? { rascunho: preset.rascunho } : {})} origem={origem.current} onClose={fechar} />
          : preset.rascunho?.missaoId === "des-mapeamento-oportunidades" || preset.rascunho?.missaoId === "des-mapeamento-lacunas"
          || preset.missaoId === "des-mapeamento-oportunidades" || preset.missaoId === "des-mapeamento-lacunas"
          ? <FormularioMapeamentoOportunidadesLacunas
              missaoId={preset.rascunho?.missaoId ?? preset.missaoId!}
              {...(preset.rascunho ? { rascunho: preset.rascunho } : {})}
              origem={origem.current}
              onClose={fechar}
            />
          : <ModalAtividade
          preset={preset}
          origem={origem.current}
          onClose={fechar}
          onVoltar={selecao ? () => setPreset(null) : undefined}
        />
      ) : selecao ? (
        <SelecionarMissao selecao={selecao} selecionarMovimento={setSelecao} selecionarMissao={iniciarFormulario} origem={origem.current} onClose={fechar} />
      ) : null}
    </Ctx.Provider>
  );
}

function SelecionarMissao({ selecao, selecionarMovimento, selecionarMissao, origem, onClose }: {
  selecao: MovimentoId | "movimentos";
  selecionarMovimento: (movimento: MovimentoId | "movimentos") => void;
  selecionarMissao: (missaoId?: string, dadosSecundarios?: boolean) => void;
  origem: HTMLElement | null;
  onClose: () => void;
}) {
  const { missoesPorMovimento } = useMeuNucleo();
  const titulo = useRef<HTMLHeadingElement>(null);
  const movimento = movimentosApresentacao.find(({ id }) => id === selecao);
  const apresentacao = movimento ? apresentacaoDoMovimento(movimento.id, missoesPorMovimento(movimento.id)) : undefined;
  const missoes = apresentacao?.bloco?.cartoes.map((cartao) => ({
    id: cartao.chave, missaoId: cartao.missaoId, titulo: cartao.titulo, descricao: cartao.descricao,
    Icon: cartao.chave === "ambientes" ? Building2 : Handshake, dadosSecundarios: cartao.chave === "suporte",
  })) ?? apresentacao?.missoes.filter((missao) => missao.status !== "concluida").map((missao) => ({
    id: missao.id, missaoId: missao.id, titulo: missao.titulo, descricao: missao.descricao, Icon: FileText, dadosSecundarios: false,
  }));

  useEffect(() => { titulo.current?.focus(); }, [selecao]);

  return (
    <Dialog open onOpenChange={(aberto) => { if (!aberto) onClose(); }}>
      <DialogPortal>
        <DialogOverlay className={classeSobreposicaoRegistro} />
        <DialogPrimitive.Content
          className={`${classeDialogRegistro} max-sm:max-h-[85dvh]`}
          onOpenAutoFocus={(event) => { event.preventDefault(); titulo.current?.focus(); }}
          onCloseAutoFocus={(event) => { event.preventDefault(); origem?.focus(); }}
        >
          <div className="flex items-start justify-between gap-2 sm:gap-3">
            <div>
              <DialogPrimitive.Title ref={titulo} tabIndex={-1} className="font-display text-2xl font-semibold max-sm:leading-tight">Registrar atividade</DialogPrimitive.Title>
              <DialogPrimitive.Description className="mt-0.5 text-base text-muted-foreground max-sm:leading-tight sm:mt-1">
                {movimento ? `Selecione uma missão de ${movimento.nome}.` : "Selecione um movimento da ROTA da Inovação."}
              </DialogPrimitive.Description>
            </div>
            <DialogPrimitive.Close asChild>
              <Button type="button" variant="outline" size="icon" aria-label="Fechar" className="shrink-0 rounded-full"><X /></Button>
            </DialogPrimitive.Close>
          </div>
          <div className="mt-2.5 grid grid-cols-2 gap-2 sm:mt-5 sm:gap-3">
            {movimento
              ? missoes?.length
                ? missoes.map(({ id, missaoId, titulo, descricao, Icon, dadosSecundarios }) => (
                  <CartaoSelecao key={id} titulo={titulo} descricao={descricao} Icon={Icon} onClick={() => selecionarMissao(missaoId, dadosSecundarios)} />
                ))
                : <p className="col-span-2 text-sm text-muted-foreground">Nenhuma missão disponível para registro neste movimento.</p>
              : movimentosApresentacao.map(({ id, nome, descricao, Icon, fundoClasse, textoClasse }) => (
                <CartaoSelecao
                  key={id}
                  titulo={`${nome.charAt(0)} – ${nome}`}
                  descricao={descricao}
                  Icon={Icon}
                  tema={`${fundoClasse} ${textoClasse}`}
                  onClick={() => selecionarMovimento(id)}
                />
              ))}
          </div>
          <div className="mt-2.5 flex flex-wrap justify-end gap-2 border-t border-border pt-2 sm:mt-5 sm:pt-4">
            {movimento ? (
              <Button type="button" variant="ghost" className="mr-auto min-h-11 whitespace-normal max-sm:px-2" onClick={() => selecionarMovimento("movimentos")}>
                <ArrowLeft /> Voltar aos movimentos
              </Button>
            ) : null}
            <DialogPrimitive.Close asChild>
              <Button type="button" variant="outline" className="min-h-11 max-sm:px-2">Cancelar</Button>
            </DialogPrimitive.Close>
          </div>
        </DialogPrimitive.Content>
      </DialogPortal>
    </Dialog>
  );
}

function CartaoSelecao({ titulo, descricao, Icon, tema = "bg-primary/10 text-primary", onClick }: {
  titulo: string;
  descricao: string;
  Icon: LucideIcon;
  tema?: string;
  onClick: () => void;
}) {
  const id = useId();
  return (
    <button
      type="button"
      aria-labelledby={`${id}-titulo`}
      aria-describedby={`${id}-descricao`}
      onClick={onClick}
      className="flex min-w-0 flex-col items-center gap-1 rounded-lg border border-border bg-surface px-1 py-1.5 text-center text-foreground enabled:hover:border-primary/50 enabled:hover:bg-primary/5 enabled:hover:shadow-sm focus-visible:outline-2 focus-visible:outline-primary motion-safe:transition-[background-color,border-color,box-shadow] sm:gap-2 sm:p-4"
    >
      <span className={`grid size-7 place-items-center rounded-md sm:size-10 ${tema}`}>
        <Icon aria-hidden="true" className="size-6 sm:size-8" />
      </span>
      <span id={`${id}-titulo`} className="break-words text-sm font-semibold leading-snug max-sm:text-base max-sm:[overflow-wrap:anywhere]">{titulo}</span>
      <span id={`${id}-descricao`} className="break-words text-xs leading-relaxed text-muted-foreground max-sm:text-sm max-sm:leading-tight max-sm:[overflow-wrap:anywhere]">{descricao}</span>
    </button>
  );
}

/** Botão principal operacional do Conector. */
export function BotaoRegistrarAtividade({
  variante = "solido",
  className = "",
  rotulo = "Registrar atividade",
}: {
  variante?: "solido" | "discreto";
  className?: string;
  rotulo?: string;
}) {
  const { abrir } = useRegistroAtividade();
  return (
    <Button
      type="button"
      onClick={() => abrir()}
      className={`tap inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full px-4 py-2.5 text-sm font-semibold ${
        variante === "solido"
          ? "panel-glow bg-primary text-primary-foreground"
          : "border border-border/70 bg-surface/60 text-foreground"
      } ${className}`}
    >
      <Plus className="h-4 w-4" strokeWidth={2.4} />
      {rotulo}
    </Button>
  );
}

/** Atalho fixo no mobile, acima da navegação inferior (uso em campo). */
export function AcaoFlutuanteAtividade() {
  const { abrir } = useRegistroAtividade();
  return (
    <Button
      type="button"
      onClick={() => abrir()}
      aria-label="Registrar atividade"
      className="tap panel-glow fixed right-4 z-40 inline-flex min-h-12 items-center gap-2 rounded-full bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground shadow-lg lg:hidden"
      style={{ bottom: "calc(5.75rem + env(safe-area-inset-bottom))" }}
    >
      <Plus className="h-4 w-4" strokeWidth={2.6} />
      Registrar atividade
    </Button>
  );
}

const campo =
  "w-full rounded-md border border-border/80 bg-surface px-3.5 py-3 text-sm outline-none transition-[border-color,box-shadow] placeholder:text-muted-foreground/60 focus:border-primary focus:ring-2 focus:ring-primary/10";
const rotuloCls = "mb-1 block text-[0.68rem] font-medium uppercase tracking-wide text-muted-foreground";

function ModalAtividade({ preset, origem, onClose, onVoltar }: {
  preset: Preset;
  origem: HTMLElement | null;
  onClose: () => void;
  onVoltar?: (() => void) | undefined;
}) {
  const { registrarAtividade, perfil } = useMeuNucleo();
  const rascunho = preset.rascunho;
  const missaoId = rascunho?.missaoId ?? preset.missaoId;
  const missaoOrigem = missaoId ? missaoTerritorialMap[missaoId] : undefined;
  const tipoAtividadeDerivadoDaMissao = Boolean(missaoId && missoesComTipoAtividadeInterno.has(missaoId));
  const tipoIdDerivado = missaoOrigem ? tipoAtividadePorFonte(missaoOrigem.fonteProgresso)?.id : undefined;
  const tiposDisponiveis = tiposAtividadeParaPerfil(perfil.perfil, rascunho?.tipoId);
  const tipoPadrao = tiposDisponiveis[0]?.id ?? "";
  const tipoPresetNovo = preset.tipoId && !tipoAtividadeMap[preset.tipoId]?.legado ? preset.tipoId : undefined;
  const novoRelatorio = (rascunho?.tipoId ?? preset.tipoId) === "relatorio";
  const [resultado, setResultado] = useState<ResultadoRegistro | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [erroEnvio, setErroEnvio] = useState<string | null>(null);

  const [inicial] = useState<FormularioAtividade>(() => ({
    tipoId: tipoAtividadeDerivadoDaMissao
      ? tipoIdDerivado ?? rascunho?.tipoId ?? tipoPresetNovo ?? tipoPadrao
      : rascunho?.tipoId ?? tipoPresetNovo ?? tipoPadrao,
    data: rascunho?.data ?? "",
    municipio: rascunho?.municipio ?? "",
    local: rascunho?.local ?? "",
    titulo: rascunho?.titulo ?? "",
    descricao: rascunho?.descricao ?? "",
    atores: rascunho?.atores ?? "",
    resultados: rascunho?.resultados ?? "",
    observacoes: rascunho?.observacoes ?? "",
    evidenciaLink: rascunho?.evidenciaLink ?? "",
  }));
  const [form, setForm] = useState(inicial);
  const [participantes, setParticipantes] = useState<SelecaoParticipantes>(() => rascunho
    ? selecaoParticipantesDeRegistro(rascunho.formaRealizacao, rascunho.participantesIdentificacao, rascunho.conectorParticipanteId, rascunho.participantesAdicionaisIds, perfil.userId)
    : selecaoInicial);
  const [participantesConhecidos] = useState(() => conhecidosParticipantesDeRegistro(rascunho?.participantesIdentificacao));
  const [erroParticipacao, setErroParticipacao] = useState<string>();
  const [erros, setErros] = useState<ErrosFormulario>({});
  const [confirmarDescarte, setConfirmarDescarte] = useState(false);
  const destinoDescarte = useRef(onClose);
  const [opcionaisAbertos, setOpcionaisAbertos] = useState(false);
  const formularioRef = useRef<HTMLFormElement>(null);
  const tituloRef = useRef<HTMLHeadingElement>(null);
  const envioUnico = useRef(criarEnvioUnico());
  const processando = useRef(false);
  const evidencias = useEvidenciasFotograficas();
  const [documento, setDocumento] = useState(rascunho?.evidenciaDocumento);
  const [carregandoFotos, setCarregandoFotos] = useState(Boolean(rascunho?.evidenciasIds?.length));
  const [falhaFotos, setFalhaFotos] = useState(false);
  const exigirFonte = Boolean(preset.dadosSecundarios || rascunho?.origemDadosSecundarios ||
    missaoId === "exp-ambiente" || form.tipoId === "ambiente_inovacao");
  const restaurarFotos = evidencias.restaurar;
  useEffect(() => {
    if (!rascunho?.evidenciasIds?.length) return;
    void restaurarFotos(rascunho.evidenciasIds)
      .catch(() => setFalhaFotos(true))
      .finally(() => setCarregandoFotos(false));
  }, [rascunho, restaurarFotos]);

  const solicitarSaida = (destino: () => void) => {
    if (processando.current) return;
    const fotosAlteradas = evidencias.fotos.length !== (rascunho?.evidenciasIds?.length ?? 0) ||
      evidencias.fotos.some((foto) => foto.arquivo || !rascunho?.evidenciasIds?.includes(foto.chave));
    const idsOriginais = rascunho ? selecaoParticipantesDeRegistro(rascunho.formaRealizacao, rascunho.participantesIdentificacao, rascunho.conectorParticipanteId, rascunho.participantesAdicionaisIds, perfil.userId).participantesIds ?? [] : [];
    const participantesAlterados = participantes.forma !== (rascunho?.formaRealizacao ?? "")
      || JSON.stringify(idsDaSelecao(participantes)) !== JSON.stringify(idsOriginais);
    if (!resultado && (formularioAlterado(form, inicial, undefined, documento !== rascunho?.evidenciaDocumento ? documento : undefined) || fotosAlteradas || participantesAlterados)) {
      destinoDescarte.current = destino;
      setConfirmarDescarte(true);
    } else destino();
  };
  const solicitarFechamento = () => solicitarSaida(onClose);

  useEffect(() => {
    if (resultado) tituloRef.current?.focus();
  }, [resultado]);

  const set = (nome: keyof FormularioAtividade) => (e: { target: { value: string } }) => {
    const proximo = { ...form, [nome]: e.target.value };
    setForm(proximo);
    if (erros[nome]) setErros((anteriores) => ({ ...anteriores, [nome]: errosFormulario(proximo, { tipoIdDerivadoDaMissao: tipoAtividadeDerivadoDaMissao })[nome] }));
  };
  const atributos = (nome: keyof FormularioAtividade) => ({
    "aria-invalid": Boolean(erros[nome]),
    "aria-describedby": erros[nome] ? `atv-${nome}-erro` : undefined,
    onBlur: () => setErros((anteriores) => ({ ...anteriores, [nome]: errosFormulario(form, { tipoIdDerivadoDaMissao: tipoAtividadeDerivadoDaMissao })[nome] })),
  });
  const erroCampo = (nome: keyof FormularioAtividade) => erros[nome]
    ? <p id={`atv-${nome}-erro`} role="alert" className="mt-1 text-sm text-destructive">{erros[nome]}</p> : null;

  const tipo = tipoAtividadeMap[form.tipoId];

  return (
    <Dialog open onOpenChange={(aberto) => { if (!aberto) solicitarFechamento(); }}>
      <DialogPortal>
        <DialogOverlay className={classeSobreposicaoRegistro} />
        <DialogPrimitive.Content
          className={classeDialogRegistro}
          aria-describedby={undefined}
          onOpenAutoFocus={(e) => { e.preventDefault(); formularioRef.current?.querySelector<HTMLElement>("select")?.focus(); }}
          onCloseAutoFocus={(e) => { e.preventDefault(); origem?.focus(); }}
          onEscapeKeyDown={(e) => { e.preventDefault(); solicitarFechamento(); }}
          onPointerDownOutside={(e) => { e.preventDefault(); solicitarFechamento(); }}
        >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[0.62rem] uppercase tracking-[0.2em] text-lilac/80">
              {resultado ? (resultado.atividade.status === "rascunho" ? "Aguardando envio" : "Registro enviado") : novoRelatorio ? "Entrega formal do Conector" : "Trabalho realizado no território"}
            </p>
            <DialogPrimitive.Title ref={tituloRef} tabIndex={-1} className="break-words font-display text-lg font-semibold [overflow-wrap:anywhere]">
              {resultado ? (resultado.atividade.status === "rascunho" ? "Rascunho salvo" : novoRelatorio ? "Relatório enviado" : "Atividade registrada") : novoRelatorio ? "Novo Relatório" : "Registrar atividade"}
            </DialogPrimitive.Title>
            {missaoOrigem && !resultado ? (
              <p className="mt-1 text-[0.7rem] text-muted-foreground">
                A partir da missão: {missaoOrigem.icone} {missaoOrigem.titulo}
              </p>
            ) : null}
          </div>
           <Button
            type="button"
            onClick={solicitarFechamento}
            disabled={enviando}
            aria-label="Fechar"
             variant="outline"
             size="icon"
             className="tap rounded-full text-muted-foreground"
          >
            <X className="h-4 w-4" />
           </Button>
        </div>

        {onVoltar && !resultado ? (
          <Button type="button" variant="ghost" size="sm" className="mt-2" disabled={enviando} onClick={() => solicitarSaida(onVoltar)}>
            <ArrowLeft /> Voltar às missões
          </Button>
        ) : null}

        {resultado ? (
          <FeedbackRegistro resultado={resultado} onClose={onClose} />
        ) : (
          <form ref={formularioRef} noValidate aria-busy={enviando}
            className="mt-4 space-y-3.5"
            onSubmit={async (e) => {
              e.preventDefault();
              if (processando.current || carregandoFotos || falhaFotos) return;
              if (rascunho?.origemDadosSecundarios && !missaoId && rascunho.tipoId !== "ambiente_inovacao") {
                setErroEnvio("Esse rascunho histórico permanece no histórico. Para um novo cadastro, use a missão Mapeamento de suporte.");
                return;
              }
              const salvarRascunho = ((e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null)?.value === "rascunho";
              const atuais = salvarRascunho
                ? {}
                : errosFormulario(form, { tipoIdDerivadoDaMissao: tipoAtividadeDerivadoDaMissao });
              if (!tipoAtividadeDerivadoDaMissao && missaoOrigem && !tipoAtividadeMap[form.tipoId]?.fontes.includes(missaoOrigem.fonteProgresso)) {
                atuais.tipoId = "Selecione um tipo compatível com esta missão.";
              }
              setErros(atuais);
              const fotosValidas = evidencias.validar(!salvarRascunho, exigirFonte, !salvarRascunho);
              const problemaParticipacao = erroParticipantes(participantes, perfil.userId);
              setErroParticipacao(problemaParticipacao);
              if (Object.keys(atuais).length) {
                if (Object.keys(atuais).some((campo) => !["tipoId", "data", "titulo", "descricao"].includes(campo))) setOpcionaisAbertos(true);
                requestAnimationFrame(() => formularioRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
                return;
              }
              if (!fotosValidas || problemaParticipacao || !participantes.forma) return;
              processando.current = true;
              setEnviando(true);
              setErroEnvio(null);
              try {
                const salvo = await envioUnico.current(async () => registrarAtividade({
                  tipoId: form.tipoId,
                  data: form.data,
                  municipio: form.municipio,
                  local: form.local,
                  titulo: form.titulo,
                  descricao: form.descricao,
                  atores: form.atores,
                  resultados: form.resultados,
                  observacoes: form.observacoes,
                  // Coluna `localizacao` preservada no banco: preenchida em branco
                  // porque o formulário não a coleta mais. Uso futuro previsto nos
                  // Instrumentos de Campo (GPS).
                  localizacao: "",
                  evidenciaFoto: rascunho?.evidenciaFoto,
                  evidenciasIds: await evidencias.enviar(),
                  origemDadosSecundarios: exigirFonte,
                  formaRealizacao: participantes.forma || null,
                  conectorParticipanteId: participantes.forma === "dupla" ? idsDaSelecao(participantes)[0] ?? null : null,
                  participantesAdicionaisIds: participantes.forma === "dupla" ? idsDaSelecao(participantes).slice(1) : [],
                  evidenciaDocumento: documento,
                  evidenciaLink: form.evidenciaLink || undefined,
                  missaoId,
                }, { rascunho: salvarRascunho, id: rascunho?.id }));
                if (salvo) setResultado(salvo);
              } catch (error) {
                setErroEnvio(error instanceof Error ? error.message : "Não foi possível enviar o registro.");
              } finally {
                processando.current = false;
                setEnviando(false);
              }
            }}
          >
            {!tipoAtividadeDerivadoDaMissao ? <div>
              <label className={rotuloCls} htmlFor="atv-tipo">Tipo de atividade (obrigatório)</label>
              <select id="atv-tipo" className={campo} value={form.tipoId} onChange={set("tipoId")} {...atributos("tipoId")}>
                {tiposDisponiveis.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.icone} {t.rotulo}{t.legado ? " · Legado" : ""}
                  </option>
                ))}
              </select>{erroCampo("tipoId")}
            </div> : null}
            {form.tipoId === "identificacao_iniciativa" ? <AjudaInovacao className="pt-0.5" /> : null}
              <div>
                <label className={rotuloCls} htmlFor="atv-data">Data (obrigatório)</label>
                <input id="atv-data" type="date" className={campo} value={form.data} onChange={set("data")} {...atributos("data")} required />{erroCampo("data")}
              </div>
            <div>
              <label className={rotuloCls} htmlFor="atv-titulo">Título da atividade (obrigatório)</label>
              <input id="atv-titulo" className={campo} maxLength={500} value={form.titulo} onChange={set("titulo")} {...atributos("titulo")} required />{erroCampo("titulo")}
            </div>
            <div>
              <label className={rotuloCls} htmlFor="atv-descricao">O que foi realizado? (obrigatório)</label>
              <textarea id="atv-descricao" className={campo} rows={3} maxLength={10000} value={form.descricao} onChange={set("descricao")} {...atributos("descricao")} required />{erroCampo("descricao")}
            </div>
            <details open={opcionaisAbertos} onToggle={(e) => setOpcionaisAbertos(e.currentTarget.open)} className="border-y border-border py-3">
              <summary className="cursor-pointer py-2 text-sm font-semibold text-primary focus-visible:outline-2 focus-visible:outline-ring">Informações adicionais</summary>
              <div className="mt-3 space-y-3.5">
              <div>
                <label className={rotuloCls} htmlFor="atv-municipio">Município (opcional)</label>
                <input id="atv-municipio" className={campo} maxLength={500} value={form.municipio} onChange={set("municipio")} {...atributos("municipio")} placeholder="Ex.: Serra" />{erroCampo("municipio")}
              </div>
            <div>
              <label className={rotuloCls} htmlFor="atv-local">Local (opcional)</label>
              <input id="atv-local" className={campo} maxLength={1000} value={form.local} onChange={set("local")} {...atributos("local")} placeholder="Bairro, instituição ou ponto de encontro" />{erroCampo("local")}
            </div>
            <div>
              <label className={rotuloCls} htmlFor="atv-atores">Atores envolvidos (opcional)</label>
              <input id="atv-atores" className={campo} maxLength={5000} value={form.atores} onChange={set("atores")} {...atributos("atores")} placeholder="Quem participou" />{erroCampo("atores")}
            </div>
            <div>
              <label className={rotuloCls} htmlFor="atv-resultados">O que essa atividade revelou ou produziu? (opcional)</label>
              <textarea id="atv-resultados" className={campo} rows={2} maxLength={10000} value={form.resultados} onChange={set("resultados")} {...atributos("resultados")} />{erroCampo("resultados")}
            </div>
            <div>
              <span className={rotuloCls}>Referências adicionais (opcionais)</span>
              <p id="atv-arquivos-aviso" className="text-sm text-muted-foreground">Para documentos, somente o nome do arquivo será registrado.</p>
              <div className="space-y-2">
                <label className="tap flex min-w-0 focus-within:ring-2 focus-within:ring-ring cursor-pointer items-center justify-center gap-2 break-words rounded-md border border-dashed border-primary/30 bg-primary/5 px-3.5 py-4 text-center text-sm text-muted-foreground [overflow-wrap:anywhere]">
                  <input
                    type="file"
                    accept=".pdf,.doc,.docx"
                    className="sr-only"
                    aria-describedby="atv-arquivos-aviso"
                    onChange={(e) => setDocumento(e.target.files?.[0]?.name)}
                  />
                   <FileText className="h-4 w-4 text-primary" /> {documento ? documento : "Selecionar nome de documento (opcional)"}
                </label>
                <label className={rotuloCls} htmlFor="atv-link">Link de evidência (opcional)</label>
                <input id="atv-link"
                  className={campo}
                  maxLength={2048} value={form.evidenciaLink}
                  onChange={set("evidenciaLink")} {...atributos("evidenciaLink")}
                   placeholder="Link de notícia, publicação ou vídeo"
                />{erroCampo("evidenciaLink")}
              </div>
            </div>
            <div>
                <label className={rotuloCls} htmlFor="atv-observacoes">Observações Finais (Caderno de Campo) (obrigatório)</label>
                <textarea id="atv-observacoes" className={campo} rows={2} maxLength={10000} value={form.observacoes} onChange={set("observacoes")} {...atributos("observacoes")} required />{erroCampo("observacoes")}
            </div>
              </div>
            </details>

            <ParticipantesAtividade valor={participantes} participantesConhecidos={participantesConhecidos} responsavelId={perfil.userId} aoAlterar={(valor) => {
              setParticipantes(valor);
              setErroParticipacao(undefined);
            }} ocupado={enviando} erro={erroParticipacao} />
            <EvidenciasFotograficas fotos={evidencias.fotos} aoAlterar={evidencias.alterar} exigirFonte={exigirFonte} ocupado={enviando || carregandoFotos || falhaFotos} progresso={evidencias.progresso} erro={evidencias.erro} />
            {falhaFotos ? <p role="alert" className="text-sm text-destructive">Não foi possível carregar as fotos do rascunho. Feche e tente abrir novamente.</p> : null}
            <Button
              type="submit"
              disabled={enviando || carregandoFotos || falhaFotos}
              className="tap panel-glow h-auto w-full rounded-full bg-primary px-5 py-3.5 text-sm font-semibold text-primary-foreground disabled:cursor-not-allowed disabled:opacity-50"
            >
              {enviando ? "ENVIANDO…" : novoRelatorio ? "ENVIAR RELATÓRIO" : "ENVIAR REGISTRO"}
            </Button>
            {rascunho?.status !== "ajustes_solicitados" ? <Button type="submit" value="rascunho" variant="outline" className="w-full" disabled={enviando || carregandoFotos || falhaFotos}>
              Salvar rascunho
            </Button> : null}
            {erroEnvio ? <p role="alert" className="text-center text-sm text-destructive">{erroEnvio}</p> : null}
            <p className="text-center text-[0.68rem] text-muted-foreground">
              {tipo && tipo.fontes.length > 0
                ? "O sistema calcula sozinho o progresso das missões a partir deste registro."
                : "O registro fica no seu histórico; sem contribuição configurada para uma missão."}
            </p>
          </form>
        )}
        </DialogPrimitive.Content>
      </DialogPortal>
      <AlertDialog open={confirmarDescarte} onOpenChange={setConfirmarDescarte}>
        <AlertDialogContent className="max-w-[calc(100%-2rem)] rounded-lg sm:max-w-md">
          <AlertDialogTitle>Descartar preenchimento?</AlertDialogTitle>
          <AlertDialogDescription>Os dados preenchidos serão perdidos. Nenhuma atividade foi enviada.</AlertDialogDescription>
          <div className="flex flex-wrap justify-end gap-2">
            <AlertDialogCancel>Continuar preenchendo</AlertDialogCancel>
            <AlertDialogAction onClick={() => destinoDescarte.current()}>Descartar</AlertDialogAction>
          </div>
        </AlertDialogContent>
      </AlertDialog>
    </Dialog>
  );
}

/** Feedback útil: o que o registro poderá alimentar e em que status está. */
function FeedbackRegistro({
  resultado,
  onClose,
}: {
  resultado: ResultadoRegistro;
  onClose: () => void;
}) {
  const { atividade } = resultado;
  const vinculo = vinculoRegistro(atividade);
  const tipo = tipoAtividadeMap[atividade.tipoId];
  const emValidacao = atividade.status === "em_validacao";

  if (atividade.status === "rascunho") {
    return (
      <div className="mt-4 space-y-4">
        <p className="text-sm text-muted-foreground">Você pode continuar o preenchimento em Minhas atividades.</p>
        <Button type="button" onClick={onClose}>Fechar</Button>
      </div>
    );
  }

  return (
    <div className="mt-4 space-y-4">
      <div className="rounded-2xl border border-emerald-400/30 bg-emerald-50 p-4">
        <p className="flex items-center gap-2 text-sm font-semibold text-emerald-700">
          <Check className="h-4 w-4" /> ATIVIDADE REGISTRADA
        </p>
        <p className="mt-2 text-sm font-semibold">
          {tipo?.icone} {tipo?.rotulo}
        </p>
        <p className="break-words text-sm [overflow-wrap:anywhere]">{atividade.titulo}</p>
        {atividade.municipio ? (
          <p className="text-[0.72rem] text-muted-foreground">{atividade.municipio}</p>
        ) : null}
      </div>

      {vinculo ? (
        <div className="space-y-2">
          <p className="text-sm text-muted-foreground">Missão vinculada: <strong className="text-foreground">{vinculo.missao.icone} {vinculo.missao.titulo}</strong></p>
          <p className="text-sm text-muted-foreground">Movimento: <strong className="text-foreground">{vinculo.movimento}</strong></p>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">Nenhuma missão contabilizada neste registro. A atividade permanece no seu histórico.</p>
      )}
      <ConsultarEvidenciasFotograficas ids={atividade.evidenciasIds ?? []} />
      <DetalhesParticipantesAtividade forma={atividade.formaRealizacao} identificacao={atividade.participantesIdentificacao} />
      {atividade.evidenciaFoto || atividade.evidenciaDocumento ? <p className="text-sm text-muted-foreground">Os nomes de arquivos legados e de documentos são referências textuais.</p> : null}

      <div className="rounded-2xl border border-border/60 bg-surface/60 p-3.5 text-[0.74rem] text-muted-foreground">
        <p>
          Status:{" "}
          <span className={emValidacao ? "font-semibold text-glow" : "font-semibold text-emerald-700"}>
            {emValidacao ? "Em validação" : "Aprovada"}
          </span>
        </p>
        <p className="mt-1">
          {!vinculo ? "Sem contribuição contabilizada para o progresso das missões." : emValidacao
            ? "Quando validada, a missão e o progresso do Núcleo são atualizados automaticamente."
            : "O progresso da missão e do Núcleo já foi atualizado automaticamente."}
        </p>
      </div>

      <Button
        type="button"
        onClick={onClose}
        variant="outline"
        className="tap h-auto w-full rounded-full px-5 py-3 text-sm font-semibold"
      >
        Fechar
      </Button>
    </div>
  );
}
