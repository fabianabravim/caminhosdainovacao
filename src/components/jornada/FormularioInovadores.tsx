import { useState } from "react";
import { Button } from "@/components/ui/button";
import { QuestionarioFluxo } from "@/components/jornada/QuestionarioFluxo";
import { MunicipioNucleoSelect } from "@/components/jornada/MunicipioNucleoSelect";
import { ResponsaveisOuvir } from "@/components/jornada/ResponsaveisOuvir";
import { idsParticipantesOuvir, identificacaoParaSalvarOuvir, normalizarIdentificacaoOuvir, validarResponsaveisOuvir } from "@/data/participantesOuvir";
import { blocosInovadores, camposIdentificacaoInovadores, fechamentoInstrumentoInovadores, versaoInstrumentoInovadores } from "@/data/instrumentoInovadores";
import { orientacoesGeraisInstrumentos } from "@/data/instrumentosOuvir";
import type { EntrevistaOuvir } from "@/lib/ouvir.functions";
import { enviarEntrevistaOuvir, salvarRascunhoOuvir } from "@/lib/ouvir.functions";
import { supabase } from "@/integrations/supabase/client";
import { missaoTerritorialMap } from "@/data/missoes.config";
import { EvidenciasFotograficas } from "@/components/jornada/EvidenciasFotograficas";
import { useEvidenciasEntrevistaOuvir } from "@/hooks/use-evidencias-entrevista-ouvir";
import { mensagemErroOuvir, mensagensErroOuvir } from "@/lib/mensagemErroOuvir";

const inputClass = "min-h-11 w-full rounded-md border border-border/80 bg-surface px-3.5 py-2.5 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/10";
const camposVazios: Record<string, string> = {
  municipio: "", iniciativa_nome: "", ano_inicio: "", entrevistado: "", contato_entrevistado: "",
  cargo_funcao: "", formacao: "", data_entrevista: "", duracao_minutos: "", nucleo_id: "",
  forma_realizacao: "", forma_aplicacao: "", pre_entrevista: "", complementacao_posterior: "",
  detalhes_complementacao: "", data_complementacao: "", meio_complementacao: "",
  consentimento_verbal: "", consentimento_gravacao: "", consentimento_fotografia: "",
};

export function FormularioInovadores({
  nucleoId,
  userId,
  entrevista,
  onCancel,
  onComplete,
}: {
  nucleoId: string | null;
  userId: string;
  entrevista: EntrevistaOuvir | undefined;
  onCancel: () => void;
  onComplete: () => void;
}) {
  const [identificacao, setIdentificacao] = useState<Record<string, string>>(() => ({
    ...camposVazios,
    ...normalizarIdentificacaoOuvir(entrevista?.resposta.identificacao),
    nucleo_id: entrevista?.nucleo_id ?? nucleoId ?? "",
  }));
  const [participantesIds, setParticipantesIds] = useState<string[]>(() => idsParticipantesOuvir(entrevista?.resposta.identificacao, userId));
  const [respostas, setRespostas] = useState<Record<string, string>>(() => entrevista?.resposta.respostas ?? {});
  const [caderno, setCaderno] = useState(entrevista?.resposta.caderno_campo ?? "");
  const [termo, setTermo] = useState<File | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const [etapa, setEtapa] = useState(entrevista ? 0 : -1);
  const evidencias = useEvidenciasEntrevistaOuvir(entrevista?.id);
  const etapas = ["Identificação", "Orientações para aplicação", ...blocosInovadores.map(({ titulo }) => titulo), "Consentimento e termo", "Caderno de Campo"];

  function setMeta(campo: string, valor: string) {
    setIdentificacao((atual) => ({ ...atual, [campo]: valor }));
  }

  async function salvar(enviar: boolean) {
    if (entrevista && evidencias.carregando) { setAviso("Aguarde o carregamento das evidências da entrevista."); return; }
    if (entrevista && evidencias.erro) { setAviso("Não foi possível carregar as evidências da entrevista. Tente novamente."); return; }
    const erroResponsaveis = validarResponsaveisOuvir(identificacao, userId, participantesIds);
    if (erroResponsaveis) {
      setAviso(erroResponsaveis);
      return;
    }
    if (enviar && identificacao["consentimento_verbal"] !== "sim") {
      setAviso("Registre o consentimento verbal da pessoa entrevistada antes de enviar.");
      return;
    }
    if (enviar && !identificacao["termo_consentimento_path"] && !termo) {
      setAviso("Anexe o termo de consentimento em PDF antes de enviar.");
      return;
    }
    if (enviar && identificacao["complementacao_posterior"] === "sim" && (
      !identificacao["detalhes_complementacao"]?.trim()
      || !identificacao["data_complementacao"]?.trim()
      || !identificacao["meio_complementacao"]?.trim()
    )) {
      setAviso("Registre a resposta complementada, a data e o meio da complementação posterior.");
      return;
    }

    setOcupado(true);
    setAviso(null);
    try {
      let dados = { ...identificacao };
      let rascunho = await salvarRascunhoOuvir({ data: {
        entrevistaId: entrevista?.id ?? null,
        instrumento: "inovadores",
        nucleoId: entrevista?.nucleo_id ?? nucleoId,
        identificacao: identificacaoParaSalvarOuvir(dados, participantesIds),
        respostas,
        cadernoCampo: caderno,
        versaoInstrumento: versaoInstrumentoInovadores,
      } });
      if (termo) {
        const path = `${userId}/${rascunho.entrevista_id}/termo-consentimento.pdf`;
        const { error } = await supabase.storage.from("ouvir-documentos").upload(path, termo, { upsert: true, contentType: "application/pdf" });
        if (error) throw new Error("Não foi possível anexar o termo de consentimento em PDF.");
        dados = { ...dados, termo_consentimento_path: path, termo_consentimento_nome: termo.name };
        setIdentificacao(dados);
        setTermo(null);
        rascunho = await salvarRascunhoOuvir({ data: {
          entrevistaId: rascunho.entrevista_id,
          instrumento: "inovadores",
          nucleoId: entrevista?.nucleo_id ?? nucleoId,
          identificacao: identificacaoParaSalvarOuvir(dados, participantesIds),
          respostas,
          cadernoCampo: caderno,
          versaoInstrumento: versaoInstrumentoInovadores,
        } });
      }
      await evidencias.salvarVinculos(rascunho.entrevista_id);
      if (enviar) {
        await enviarEntrevistaOuvir({ data: { entrevistaId: rascunho.entrevista_id } });
        setAviso("Entrevista enviada para validação da Coordenação.");
      } else {
        setAviso("Rascunho salvo. Você pode continuar preenchendo depois.");
      }
      onComplete();
    } catch (error) {
      setAviso(mensagemErroOuvir(error, enviar ? mensagensErroOuvir.envio : mensagensErroOuvir.rascunho));
    } finally {
      setOcupado(false);
    }
  }

  return (
    <form className="space-y-5" noValidate onSubmit={(event) => { event.preventDefault(); void salvar(true); }}>
      <QuestionarioFluxo titulo="Entrevista com inovadores" descricao="Roteiro semiestruturado de Ouvir para registrar a trajetória, a atuação e as necessidades de inovadores." instrucoes={<ul className="list-disc space-y-1 pl-5">{orientacoesGeraisInstrumentos.map((item) => <li key={item}>{item}</li>)}</ul>} pontosXp={missaoTerritorialMap["exp-escuta"]?.pontuacao ?? 0} mostrarInstrucoes={false} etapas={etapas} etapa={Math.max(0, etapa)} iniciado={etapa >= 0} aoIniciar={() => setEtapa(0)} aoSelecionarEtapa={setEtapa} aoVoltar={onCancel} acaoRascunho={<Button type="button" variant="outline" disabled={ocupado} onClick={() => void salvar(false)}>{ocupado ? "Salvando…" : "Salvar rascunho"}</Button>} textoFinalizar={entrevista?.status === "ajustes_solicitados" ? "Reenviar para validação" : "Enviar para validação"} ocupado={ocupado}>
      {etapa === 0 ? <>
      <section className="panel space-y-4 rounded-lg p-4 sm:p-5">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">Roteiro semiestruturado · Instrumento 4</p>
          <h3 className="mt-1 text-lg font-semibold">Bloco 0 – Identificação</h3>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm font-medium" htmlFor="in-nucleo">Núcleo Territorial (vínculo do Conector)
            <input id="in-nucleo" className={`${inputClass} mt-1.5`} value={entrevista?.nucleo_id ?? nucleoId ?? "Sem vínculo · conta de teste"} readOnly />
          </label>
          {camposIdentificacaoInovadores.map(({ id, label, tipo }) => id === "municipio" ? (
            <MunicipioNucleoSelect key={id} id="in-municipio" nucleoId={entrevista?.nucleo_id ?? nucleoId} value={identificacao[id] ?? ""} onChange={(valor) => setMeta(id, valor)} />
          ) : (
            <label key={id} className="block text-sm font-medium" htmlFor={`in-${id}`}>
              {label} <span className="text-destructive" aria-hidden="true">*</span>
              <input id={`in-${id}`} type={tipo === "numero" ? "number" : tipo === "data" ? "date" : "text"} min={tipo === "numero" ? 1 : undefined} className={`${inputClass} mt-1.5`} value={identificacao[id] ?? ""} onChange={(event) => setMeta(id, event.target.value)} required />
            </label>
          ))}
          <p className="text-xs leading-relaxed text-muted-foreground sm:col-span-2">O recorte prioriza iniciativas inovadoras a partir de 2023; iniciativas anteriores também podem ser registradas, e empresas mais antigas podem ser consideradas quando a inovação identificada for recente.</p>
          <label className="block text-sm font-medium" htmlFor="in-forma-aplicacao">Forma de aplicação <span className="text-destructive" aria-hidden="true">*</span>
            <select id="in-forma-aplicacao" className={`${inputClass} mt-1.5`} value={identificacao["forma_aplicacao"]} onChange={(event) => setMeta("forma_aplicacao", event.target.value)} required>
              <option value="">Selecione</option><option value="presencial">Presencial</option><option value="telefone">Telefone</option><option value="videochamada">Videochamada</option>
            </select>
          </label>
          {([
            ["pre_entrevista", "Houve pré-entrevista?"],
            ["complementacao_posterior", "Respostas complementadas depois?"],
            ["consentimento_verbal", "Consentimento verbal para participação?"],
            ["consentimento_gravacao", "Consentimento para gravação?"],
            ["consentimento_fotografia", "Consentimento para registro fotográfico?"],
          ] as const).map(([id, label]) => (
            <label key={id} className="block text-sm font-medium" htmlFor={`in-${id}`}>{label} <span className="text-destructive" aria-hidden="true">*</span>
              <select id={`in-${id}`} className={`${inputClass} mt-1.5`} value={identificacao[id] ?? ""} onChange={(event) => setMeta(id, event.target.value)} required>
                <option value="">Selecione</option><option value="sim">Sim</option><option value="nao">Não</option>
              </select>
            </label>
          ))}
          {identificacao["complementacao_posterior"] === "sim" ? <>
            <label className="block text-sm font-medium sm:col-span-2" htmlFor="in-detalhes-complementacao">Respostas complementadas e informação acrescentada depois
              <textarea id="in-detalhes-complementacao" className={`${inputClass} mt-1.5 min-h-20`} value={identificacao["detalhes_complementacao"]} onChange={(event) => setMeta("detalhes_complementacao", event.target.value)} required />
            </label>
            <label className="block text-sm font-medium" htmlFor="in-data-complementacao">Data da complementação posterior
              <input id="in-data-complementacao" type="date" className={`${inputClass} mt-1.5`} value={identificacao["data_complementacao"]} onChange={(event) => setMeta("data_complementacao", event.target.value)} required />
            </label>
            <label className="block text-sm font-medium" htmlFor="in-meio-complementacao">Meio da complementação (WhatsApp, e-mail etc.)
              <input id="in-meio-complementacao" className={`${inputClass} mt-1.5`} value={identificacao["meio_complementacao"]} onChange={(event) => setMeta("meio_complementacao", event.target.value)} required />
            </label>
          </> : null}
        </div>
        <ResponsaveisOuvir identificacao={identificacao} aoAlterar={setMeta} userId={userId} participantesIds={participantesIds} aoAlterarParticipantes={setParticipantesIds} ocupado={ocupado} />
      </section>

      </> : null}

      {etapa === 1 ? <section className="panel rounded-lg p-4 sm:p-5">
        <h3 className="font-semibold">Orientações gerais para os Conectores</h3>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed text-muted-foreground">
          {orientacoesGeraisInstrumentos.map((orientacao) => <li key={orientacao}>{orientacao}</li>)}
          <li>Em todas as perguntas, registre em texto livre os principais pontos da fala do respondente. Use linguagem simples e próxima do dia a dia. Se a pessoa já tiver respondido uma pergunta ao contar a história da iniciativa, não a repita: confirme e registre no item correspondente.</li>
        </ul>
      </section> : null}

      {blocosInovadores.map((bloco, indice) => etapa === indice + 2 ? (
        <section key={bloco.titulo} className="panel space-y-4 rounded-lg p-4 sm:p-5">
          <h3 className="text-lg font-semibold">{bloco.titulo}</h3>
          {bloco.orientacao ? <p className="text-sm font-medium">{bloco.orientacao}</p> : null}
          {bloco.perguntas.map((pergunta) => (
            <label key={pergunta.id} className="block text-sm font-medium" htmlFor={`in-${pergunta.id}`}>
              <span className="block leading-relaxed"><span className="text-primary">{pergunta.numero}.</span> {pergunta.texto}{pergunta.numero !== "13" ? <> <span className="text-destructive" aria-hidden="true">*</span></> : null}</span>
              {pergunta.apoio ? <span className="mt-1.5 block rounded-md bg-primary/5 p-3 text-xs font-normal leading-relaxed text-muted-foreground"><strong className="text-foreground">Apoio ao entrevistador:</strong> {pergunta.apoio}</span> : null}
              <textarea id={`in-${pergunta.id}`} className={`${inputClass} mt-2 min-h-28`} rows={4} maxLength={12000} value={respostas[pergunta.id] ?? ""} onChange={(event) => setRespostas((atual) => ({ ...atual, [pergunta.id]: event.target.value }))} required={pergunta.numero !== "13"} />
            </label>
          ))}
        </section>
      ) : null)}

      {etapa === etapas.length - 2 ? <>
      <p className="rounded-md bg-surface p-3 text-sm leading-relaxed text-muted-foreground">{fechamentoInstrumentoInovadores}</p>
      <section className="panel space-y-2 rounded-lg p-4 sm:p-5">
        <label className="block text-sm font-semibold" htmlFor="in-termo">Termo de Consentimento Livre e Esclarecido (PDF) <span className="text-destructive" aria-hidden="true">*</span></label>
        <p className="text-xs leading-relaxed text-muted-foreground">Anexe o termo junto com o questionário e o Caderno de Campo. Limite: 10 MB.</p>
        <input id="in-termo" type="file" accept="application/pdf,.pdf" className="block min-h-11 w-full text-sm file:mr-3 file:min-h-10 file:rounded-md file:border-0 file:bg-primary/10 file:px-3 file:font-semibold file:text-primary" onChange={(event) => {
          const file = event.target.files?.[0] ?? null;
          if (file && (file.type !== "application/pdf" || file.size > 10 * 1024 * 1024)) {
            setAviso("Selecione um arquivo PDF de até 10 MB.");
            event.target.value = "";
            return;
          }
          setTermo(file);
        }} />
        <p className="text-xs text-muted-foreground">{termo?.name ?? identificacao["termo_consentimento_nome"] ?? "Nenhum termo anexado"}</p>
      </section>
      </> : null}
      {etapa === etapas.length - 1 ? <>
      <section className="panel space-y-2 rounded-lg border-2 border-primary/20 p-4 sm:p-5">
        <label className="block text-lg font-semibold" htmlFor="in-caderno">Caderno de Campo</label>
        <p className="text-sm leading-relaxed text-muted-foreground">Anotações das impressões e captação daquilo que não foi dito pelo entrevistado. Digite e envie junto com o questionário.</p>
        <textarea id="in-caderno" className={`${inputClass} min-h-36`} rows={6} maxLength={20000} value={caderno} onChange={(event) => setCaderno(event.target.value)} />
      </section>
      </> : null}
      {etapa === etapas.length - 1 ? <>
        {evidencias.erro ? <p role="alert" className="text-sm text-destructive">Não foi possível carregar as evidências da entrevista. <button type="button" className="min-h-11 underline" onClick={() => void evidencias.recarregar()}>Tentar novamente</button></p> : null}
        <EvidenciasFotograficas fotos={evidencias.fotos.fotos} aoAlterar={evidencias.fotos.alterar} progresso={evidencias.fotos.progresso} erro={evidencias.fotos.erro} titulo="Evidências fotográficas (opcionais)" descricao="Se desejar, anexe fotos de apoio à entrevista. Você pode incluir até dez. Capturas de sites institucionais e imagens documentais são aceitas. Informe a instituição e o link ou a referência do documento, se houver." aviso="Não fotografe o entrevistado sem a autorização dele." exigirFoto={false} exigirFonte={false} mostrarFonteOpcional ocupado={ocupado || evidencias.carregando} />
      </> : null}
      {aviso ? <p role="status" className="rounded-md border border-border bg-surface p-3 text-sm">{aviso}</p> : null}
      </QuestionarioFluxo>
    </form>
  );
}
