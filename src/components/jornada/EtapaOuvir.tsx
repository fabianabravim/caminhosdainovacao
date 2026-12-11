import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowRight, BriefcaseBusiness, Building2, FlaskConical, Lightbulb, Plus, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FormularioGestoresPublicos } from "@/components/jornada/FormularioGestoresPublicos";
import { FormularioSetorProdutivo } from "@/components/jornada/FormularioSetorProdutivo";
import { FormularioInstituicoesPesquisa } from "@/components/jornada/FormularioInstituicoesPesquisa";
import { FormularioInovadores } from "@/components/jornada/FormularioInovadores";
import { RelatorioEntrevistaOuvir } from "@/components/jornada/RelatorioEntrevistaOuvir";
import { instrumentosOuvir, type InstrumentoOuvirId } from "@/data/instrumentosOuvir";
import { useMeuNucleo } from "@/context/meuNucleoBase";
import { listarEntrevistasOuvir } from "@/lib/ouvir.functions";

const statusLabel = {
  rascunho: "Rascunho",
  pendente_validacao: "Pendente de validação",
  ajustes_solicitados: "Ajustes solicitados",
  aprovada: "Aprovada · concluída",
} as const;

const iconesInstrumento: Record<InstrumentoOuvirId, LucideIcon> = {
  gestores_publicos: Building2,
  setor_produtivo: BriefcaseBusiness,
  instituicoes_pesquisa_inovacao: FlaskConical,
  inovadores: Lightbulb,
};

const statusEntrevista = [
  { chave: "rascunho", rotulo: "Rascunhos", estilo: "border-border/70 bg-surface/60 text-muted-foreground" },
  { chave: "pendente_validacao", rotulo: "Em validação", estilo: "border-glow/50 bg-glow/10 text-glow" },
  { chave: "ajustes_solicitados", rotulo: "Ajustes solicitados", estilo: "border-amber-400/40 bg-amber-50 text-amber-700" },
  { chave: "aprovada", rotulo: "Aprovadas", estilo: "border-emerald-400/40 bg-emerald-50 text-emerald-700" },
] as const;

function mensagemDiagnostica(error: unknown): string {
  const detalhes = typeof error === "object" && error !== null
    ? error as { message?: unknown; code?: unknown }
    : {};
  const codigo = typeof detalhes.code === "string" && /^[A-Z0-9]{3,12}$/.test(detalhes.code)
    ? detalhes.code
    : undefined;
  const original = typeof detalhes.message === "string"
    ? detalhes.message
    : typeof error === "string" ? error : "Erro sem mensagem disponível.";
  const mensagem = original
    .replace(/\bBearer\s+\S+/gi, "Bearer [redigido]")
    .replace(/\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b/g, "[token redigido]")
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, "[email redigido]")
    .replace(/\b[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}\b/gi, "[id redigido]")
    .replace(/https?:\/\/[^\s"']+/gi, "[url redigida]")
    .replace(/[\r\n\t]/g, " ")
    .slice(0, 500);
  return codigo && !mensagem.includes(`code=${codigo}`) ? `code=${codigo} message=${mensagem}` : mensagem;
}

export function EtapaOuvir({ compacta = false }: { compacta?: boolean } = {}) {
  const { perfil } = useMeuNucleo();
  const [instrumento, setInstrumento] = useState<InstrumentoOuvirId | null>(null);
  const [entrevistaId, setEntrevistaId] = useState<string | null>(null);
  const queryClient = useQueryClient();
  const carregar = useServerFn(listarEntrevistasOuvir);
  const consulta = useQuery({ queryKey: ["entrevistas-ouvir"], queryFn: () => carregar() });
  const entrevistas = consulta.data ?? [];
  const diagnostico = consulta.error ? mensagemDiagnostica(consulta.error) : null;
  const editando = entrevistas.find((item) => item.id === entrevistaId);

  async function atualizou() {
    setEntrevistaId(null);
    setInstrumento(null);
    await queryClient.invalidateQueries({ queryKey: ["entrevistas-ouvir"] });
  }

  if (instrumento === "gestores_publicos" && perfil.perfil === "CONECTOR" && perfil.nucleoId) {
    return <FormularioGestoresPublicos nucleoId={perfil.nucleoId} userId={perfil.userId} entrevista={editando} onCancel={() => { setInstrumento(null); setEntrevistaId(null); }} onComplete={() => void atualizou()} />;
  }
  if (instrumento === "setor_produtivo" && perfil.perfil === "CONECTOR" && perfil.nucleoId) {
    return <FormularioSetorProdutivo nucleoId={perfil.nucleoId} userId={perfil.userId} entrevista={editando} onCancel={() => { setInstrumento(null); setEntrevistaId(null); }} onComplete={() => void atualizou()} />;
  }
  if (instrumento === "instituicoes_pesquisa_inovacao" && perfil.perfil === "CONECTOR" && perfil.nucleoId) {
    return <FormularioInstituicoesPesquisa nucleoId={perfil.nucleoId} userId={perfil.userId} entrevista={editando} onCancel={() => { setInstrumento(null); setEntrevistaId(null); }} onComplete={() => void atualizou()} />;
  }
  if (instrumento === "inovadores" && perfil.perfil === "CONECTOR" && perfil.nucleoId) {
    return <FormularioInovadores nucleoId={perfil.nucleoId} userId={perfil.userId} entrevista={editando} onCancel={() => { setInstrumento(null); setEntrevistaId(null); }} onComplete={() => void atualizou()} />;
  }

  return (
    <div className={compacta ? "min-w-0" : "space-y-6"}>
      {!compacta ? (
        <section className="relative overflow-hidden rounded-lg bg-brand-dark px-5 py-7 text-primary-foreground sm:px-8">
        <div className="topo-lines absolute inset-0 opacity-35" />
        <div className="relative max-w-3xl">
          <p className="text-[0.65rem] font-semibold uppercase tracking-[0.18em] text-energy">Movimento OUVIR</p>
          <h2 className="mt-2 font-brand-condensed text-3xl font-semibold sm:text-4xl">Instrumentos de campo</h2>
          <p className="mt-3 text-sm leading-relaxed text-primary-foreground/75">Registre entrevistas com os atores do território. Cada instrumento segue seu roteiro oficial e é enviado à Coordenação para validação.</p>
          {perfil.perfil === "COORDENACAO" || perfil.perfil === "ADMINISTRADOR" ? <Button asChild variant="outline" className="mt-4"><Link to="/ouvir-validacao">Revisar entrevistas <ArrowRight /></Link></Button> : null}
        </div>
        </section>
      ) : null}

      {!compacta ? (
        <section>
        <div className="mb-3">
          <h3 className="text-lg font-semibold">Selecione o público do instrumento</h3>
          <p className="mt-1 text-sm text-muted-foreground">Os questionários são independentes. Os instrumentos ainda sem documento oficial permanecem indisponíveis para preenchimento.</p>
        </div>
        </section>
      ) : null}
      {compacta && diagnostico ? (
        <div role="alert" className="mb-3 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-xs">
          <p className="font-semibold text-destructive">Não foi possível consultar a situação das entrevistas.</p>
          <p className="mt-1 break-words text-muted-foreground"><span className="font-semibold">Diagnóstico técnico:</span> {diagnostico}</p>
        </div>
      ) : null}
      <section>
        <div className="grid min-w-0 auto-rows-fr grid-cols-1 gap-2.5 md:grid-cols-2">
          {instrumentosOuvir.map((item) => (
            <article key={item.id} className="panel flex h-full min-w-0 flex-col rounded-2xl border border-[#7F6AAF]/20 bg-card p-5 shadow-sm transition-shadow hover:shadow-md">
              <div className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-start gap-3 md:grid-cols-[auto_minmax(0,1fr)_minmax(10rem,14rem)]">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#7F6AAF]/10 text-[#6B4FA0]" aria-hidden="true">
                  {(() => { const Icone = iconesInstrumento[item.id]; return <Icone className="h-5 w-5" strokeWidth={2} />; })()}
                </span>
                <div className="col-span-2 row-start-2 min-w-0 pt-0.5 md:col-span-1 md:col-start-2 md:row-start-1">
                  <h4 className="text-base font-semibold leading-snug text-[#463868] [overflow-wrap:anywhere]">{item.titulo}</h4>
                  <p className="mt-1.5 break-words text-sm leading-relaxed text-muted-foreground [overflow-wrap:anywhere]">{item.descricao}</p>
                </div>
                <div className="col-start-2 row-start-1 min-w-0 text-right md:col-start-3">
                  <p className="whitespace-nowrap text-lg font-bold leading-tight text-[#6B4FA0]">+100 XP</p>
                  <p className="mt-1 break-words text-xs font-medium leading-snug text-right text-muted-foreground">Cada entrevista realizada gera 100 XP após validação da Coordenação.</p>
                </div>
              </div>
              <div className="mt-4 min-h-7" aria-live="polite">
                {consulta.isLoading ? <span className="text-xs text-muted-foreground">Carregando situação…</span> : consulta.error ? <span className="text-xs text-destructive">Situação indisponível</span> : (() => {
                  const registros = entrevistas.filter(({ instrumento: id }) => id === item.id);
                  const contagens = statusEntrevista.map((status) => ({ ...status, quantidade: registros.filter(({ status: atual }) => atual === status.chave).length })).filter(({ quantidade }) => quantidade > 0);
                  if (contagens.length) return <div className="flex flex-wrap gap-1.5">{contagens.map((status) => <span key={status.chave} className={`w-fit rounded-full border px-3 py-1 text-xs font-semibold ${status.estilo}`}>{status.rotulo}: {status.quantidade}</span>)}</div>;
                  return <span className="w-fit rounded-full border border-border bg-secondary/60 px-3 py-1 text-xs font-semibold text-muted-foreground">{!item.disponivel ? "Aguardando documento oficial" : "Nenhuma entrevista iniciada"}</span>;
                })()}
              </div>
              <div className="mt-auto pt-4">
                <Button
                  type="button"
                  disabled={!item.disponivel || perfil.perfil !== "CONECTOR" || !perfil.nucleoId}
                  onClick={() => { setEntrevistaId(null); setInstrumento(item.id); }}
                  className="tap min-h-11 w-full rounded-full bg-[#6B4FA0] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#463868] disabled:cursor-not-allowed disabled:opacity-55"
                >
                  <Plus className="mr-2 h-4 w-4" strokeWidth={2.5} aria-hidden="true" />
                  Iniciar entrevista
                </Button>
              </div>
            </article>
          ))}
        </div>
      </section>

      {!compacta ? (
        <section className="space-y-3">
        <div><h3 className="text-lg font-semibold">Entrevistas registradas</h3><p className="mt-1 text-sm text-muted-foreground">A Coordenação acessa os registros conforme as permissões do Núcleo.</p></div>
        {consulta.isLoading ? <p className="panel rounded-lg p-5 text-sm text-muted-foreground">Carregando entrevistas…</p> : consulta.error ? <div role="alert" className="panel rounded-lg p-5 text-sm"><p className="font-semibold text-destructive">Não foi possível carregar as entrevistas.</p><p className="mt-1 break-words text-muted-foreground">Diagnóstico técnico: {diagnostico}</p></div> : entrevistas.length ? entrevistas.map((item) => (
          <article key={item.id} className="panel space-y-3 rounded-lg p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div><p className="text-xs font-semibold uppercase tracking-wide text-primary">{instrumentosOuvir.find(({ id }) => id === item.instrumento)?.titulo}</p><h4 className="mt-1 font-semibold">{item.resposta.identificacao["entrevistado"] || "Entrevista sem identificação"}</h4><p className="mt-1 text-sm text-muted-foreground">{item.resposta.identificacao[item.instrumento === "setor_produtivo" ? "municipio_sede" : "municipio"]} · Núcleo {item.nucleo_id} · {item.resposta.identificacao["data_entrevista"]}</p></div>
              <span className="rounded-full border border-border px-3 py-1 text-xs font-semibold">{statusLabel[item.status]}</span>
            </div>
              {item.status === "ajustes_solicitados" ? <p className="rounded-md border border-amber-400/40 bg-amber-50 p-3 text-sm text-amber-900">{item.avaliacoes[0]?.justificativa}</p> : null}
            <div className="flex flex-wrap gap-2">
              {perfil.userId === item.conector_id && (item.status === "rascunho" || item.status === "ajustes_solicitados") ? <Button type="button" variant="outline" onClick={() => { setInstrumento(item.instrumento as InstrumentoOuvirId); setEntrevistaId(item.id); }}>Continuar preenchimento</Button> : null}
              <details className="w-full"><summary className="cursor-pointer text-sm font-semibold text-primary">Visualizar relatório e histórico</summary><div className="mt-3"><RelatorioEntrevistaOuvir entrevista={item} /></div></details>
            </div>
          </article>
        )) : <div className="panel rounded-lg p-6 text-center"><p className="font-semibold">Nenhuma entrevista registrada</p><p className="mt-1 text-sm text-muted-foreground">Rascunhos, envios e entrevistas aprovadas aparecerão aqui.</p></div>}
        </section>
      ) : null}
    </div>
  );
}
