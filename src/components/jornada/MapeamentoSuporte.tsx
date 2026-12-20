import { useId, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { QuestionarioFluxo } from "@/components/jornada/QuestionarioFluxo";
import { CancelarRascunho } from "@/components/jornada/CancelarRascunho";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { useMeuNucleo } from "@/context/meuNucleoBase";
import { missaoTerritorialMap } from "@/data/missoes.config";
import { supabase } from "@/integrations/supabase/client";
import { municipiosES } from "@/lib/municipiosES";
import { consultarSuporte, listarSuportes, situacaoSuporte, type SuporteRegistro } from "@/lib/mapeamentoSuporte.browser";
import { conhecidosParticipantesDeRegistro, erroParticipantes, idsDaSelecao, selecaoInicial, selecaoParticipantesDeRegistro, type SelecaoParticipantes } from "@/lib/participantesAtividade";
import { useEvidenciasFotograficas } from "@/hooks/use-evidencias-fotograficas";
import { criarUuid } from "@/lib/uuid";
import {
  identificacaoSuporte, orientacoesEspecificasSuporte, perguntasPorTipoDeSuporte, tiposSuporte,
  versaoCatalogoSuporte, type PerguntaSuporte, type RespostaSuporte, type RespostasSuporte, type TipoSuporte,
} from "@/data/mapeamentoSuporte";
import { ConsultarEvidenciasFotograficas, EvidenciasFotograficas } from "./EvidenciasFotograficas";
import { DetalhesParticipantesAtividade, ParticipantesAtividade } from "./ParticipantesAtividade";

const etapas = ["Identificação geral", "Questionário específico", "Evidências fotográficas"];
const campo = "min-h-11 min-w-0 w-full rounded-md border border-border bg-surface px-3 py-2 text-sm";
const xpSuporte = missaoTerritorialMap["rec-mapeamento-suporte"]?.pontuacao ?? 0;
const tipoPorId = (id: string | null) => tiposSuporte.find(({ id: tipo }) => id === tipo)?.rotulo;
const objetivo: PerguntaSuporte = { id: "objetivo", enunciado: identificacaoSuporte.objetivo, tipo: "texto", campos: [] };
const perguntasGerais = [objetivo, identificacaoSuporte.publicoAlvo];
type Detalhe = Awaited<ReturnType<typeof consultarSuporte>>;
type Editor = { registro: SuporteRegistro; detalhe: Detalhe } | "novo";

const textos = (valor: RespostaSuporte | undefined) => valor?.filter((item): item is string => typeof item === "string") ?? [];
const escolhas = (valor: RespostaSuporte | undefined) =>
  valor?.filter((item): item is { indice: number; complemento: string } => typeof item !== "string") ?? [];
const rotulo = (opcao: string | { rotulo: string }) => typeof opcao === "string" ? opcao : opcao.rotulo;

function completa(pergunta: PerguntaSuporte, valor: RespostaSuporte | undefined) {
  if (pergunta.tipo === "texto") {
    const valores = textos(valor);
    return valores.length === (pergunta.campos.length || 1) && valores.every((item) => item.trim());
  }
  const marcadas = escolhas(valor);
  return marcadas.length > 0 && marcadas.every(({ indice, complemento }) =>
    pergunta.opcoes[indice] !== undefined && (typeof pergunta.opcoes[indice] === "string" || complemento.trim()));
}

function QuestaoSuporte({ pergunta, valor, gravar }: {
  pergunta: PerguntaSuporte; valor: RespostaSuporte | undefined; gravar: (valor: RespostaSuporte) => void;
}) {
  const id = useId();
  if (pergunta.tipo === "texto") {
    const rotulos = pergunta.campos.length ? pergunta.campos : [pergunta.enunciado];
    const valores = rotulos.map((_, i) => textos(valor)[i] ?? "");
    return (
      <fieldset className="min-w-0 space-y-2">
        {pergunta.campos.length ? <legend className="text-sm font-medium">{pergunta.enunciado}</legend> : null}
        {rotulos.map((nome, i) => (
          <label key={nome} className="block min-w-0 space-y-1 text-sm font-medium">
            <span>{nome}</span>
            <input className={campo} maxLength={4000} value={valores[i]}
              onChange={(e) => gravar(valores.map((anterior, j) => j === i ? e.target.value : anterior))} />
          </label>
        ))}
      </fieldset>
    );
  }
  const marcadas = escolhas(valor);
  const multipla = pergunta.modalidade === "multipla";
  return (
    <fieldset className="min-w-0 space-y-1">
      <legend className="text-sm font-medium">{pergunta.enunciado}</legend>
      {pergunta.opcoes.map((opcao, indice) => {
        const selecionada = marcadas.find((item) => item.indice === indice);
        return (
          <div key={indice} className="min-w-0">
            <label className="flex min-h-10 items-start gap-2 py-2 text-sm">
              <input className="mt-0.5 size-4 shrink-0 accent-primary" name={id} type={multipla ? "checkbox" : "radio"}
                checked={Boolean(selecionada)} onChange={(e) => gravar(e.target.checked
                  ? [...(multipla ? marcadas : []), { indice, complemento: "" }]
                  : marcadas.filter((item) => item.indice !== indice))} />
              <span>{rotulo(opcao)}</span>
            </label>
            {selecionada && typeof opcao !== "string" ? (
              <label className="ml-6 block space-y-1 text-sm">
                <span>{opcao.complemento}</span>
                <input aria-label={`${opcao.complemento} — ${opcao.rotulo}`} className={campo} maxLength={4000} value={selecionada.complemento}
                  onChange={(e) => gravar(marcadas.map((item) => item.indice === indice ? { ...item, complemento: e.target.value } : item))} />
              </label>
            ) : null}
          </div>
        );
      })}
    </fieldset>
  );
}

export function DetalhesSuporte({ registro, detalhe }: { registro: SuporteRegistro; detalhe: Detalhe }) {
  const exibir = (lista: readonly PerguntaSuporte[], respostas: RespostasSuporte) => lista.map((pergunta) => {
    const valor = respostas[pergunta.id];
    const linhas = pergunta.tipo === "texto"
      ? textos(valor).map((texto, i) => [pergunta.campos[i], texto].filter(Boolean).join(" "))
      : escolhas(valor).map(({ indice, complemento }) => {
        const opcao = pergunta.opcoes[indice];
        return [opcao ? rotulo(opcao) : "", complemento].filter(Boolean).join(" ");
      });
    return <div key={pergunta.id} className="min-w-0"><dt className="font-medium">{pergunta.enunciado}</dt>
      <dd className="break-words text-muted-foreground">{linhas.filter(Boolean).join(" · ") || "—"}</dd></div>;
  });
  return (
    <div className="space-y-4">
      <DetalhesParticipantesAtividade forma={registro.forma_realizacao} identificacao={registro.participantes_identificacao} />
      <p className="text-sm">{tipoPorId(registro.tipo)} · {registro.municipio ?? "Município pendente"} · {registro.ano_referencia ?? "Ano pendente"}</p>
      <dl className="grid gap-3 text-sm sm:grid-cols-2">
        {exibir(perguntasGerais, detalhe.respostas.identificacao)}
        {exibir(registro.tipo ? perguntasPorTipoDeSuporte[registro.tipo] : [], detalhe.respostas.especificas)}
      </dl>
      {detalhe.respostas.cadernoCampo ? <p className="whitespace-pre-wrap break-words text-sm"><strong>Observações Finais (Caderno de Campo):</strong> {detalhe.respostas.cadernoCampo}</p> : null}
      <ConsultarEvidenciasFotograficas ids={registro.evidencias_ids} />
      {detalhe.revisoes.length ? <div><h4 className="font-semibold">Histórico de revisões</h4>
        <ul className="mt-2 space-y-2 text-sm">{detalhe.revisoes.map((r) => <li key={r.versao}>
          <strong>Versão {r.versao} · {r.decisao === "aprovado" ? "Aprovado" : "Ajustes solicitados"}</strong>
          {r.comentario ? <p className="whitespace-pre-wrap break-words">{r.comentario}</p> : null}
        </li>)}</ul></div> : null}
    </div>
  );
}

export function MapeamentoSuporte({ iniciarCadastro }: { iniciarCadastro: boolean }) {
  const { perfil, abrangenciaGlobalTeste } = useMeuNucleo();
  const queryClient = useQueryClient();
  const [editor, setEditor] = useState<Editor | null>(iniciarCadastro ? "novo" : null);
  const [consulta, setConsulta] = useState<Exclude<Editor, string> | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [aviso, setAviso] = useState("");
  const lista = useQuery({ queryKey: ["suportes", perfil.userId], queryFn: () => listarSuportes(perfil.userId),
    enabled: perfil.perfil === "CONECTOR" && !editor, retry: false });

  async function abrir(registro: SuporteRegistro, editar: boolean) {
    setAviso("");
    setCarregando(true);
    try {
      const detalhe = await consultarSuporte(registro);
      if (editar) setEditor({ registro, detalhe });
      else setConsulta({ registro, detalhe });
    } catch (erro) {
      setAviso(erro instanceof Error ? erro.message : "Não foi possível abrir o cadastro.");
    } finally { setCarregando(false); }
  }

  if (perfil.perfil !== "CONECTOR") return <p className="panel p-5">O cadastro de suporte está disponível para Conectores.</p>;
  if (editor) return <FormularioSuporte editor={editor} userId={perfil.userId} voltar={(mensagem) => {
    setAviso(mensagem ?? "");
    setConsulta(null);
    setEditor(null);
    if (mensagem) void lista.refetch();
  }} />;
  return <div className="space-y-4">
    <section className="panel flex flex-wrap items-center justify-between gap-3 rounded-lg p-5">
      <div><h2 className="font-brand-condensed text-2xl font-semibold">Meus cadastros de suporte</h2>
        <p className="text-sm text-muted-foreground">{abrangenciaGlobalTeste ? "Os registros desta conta são isolados e não geram XP oficial." : `${xpSuporte} pontos por cadastro aprovado pela Coordenação.`}</p></div>
      <Button asChild variant="outline"><Link to="/missoes">Escolher missão para cadastrar</Link></Button>
    </section>
    {aviso ? <p role="status">{aviso}</p> : null}
    {lista.isLoading ? <p role="status">Carregando cadastros…</p> : null}
    {lista.isError ? <p role="alert">A consulta de suporte está indisponível neste ambiente.</p> : null}
    {lista.data?.length === 0 ? <p className="panel rounded-lg p-5">Nenhum suporte cadastrado ainda.</p> : null}
    {lista.data?.map((item) => {
      const podeEditar = item.conector_id === perfil.userId && (item.status === "rascunho" || item.status === "ajustes_solicitados");
      return <section key={item.id} className="panel space-y-3 rounded-lg p-4">
        <h3 className="font-semibold">{tipoPorId(item.tipo) ?? "Rascunho sem tipo"} · {item.municipio ?? "Município pendente"}</h3>
        <p className="text-sm">{situacaoSuporte[item.status]}</p>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" disabled={carregando} onClick={() => void abrir(item, false)}>Consultar cadastro</Button>
          {podeEditar ? <Button type="button" disabled={carregando} onClick={() => void abrir(item, true)}>
            {item.status === "rascunho" ? "Continuar rascunho" : "Corrigir e reenviar"}
          </Button> : null}
          {item.status === "rascunho" && item.conector_id === perfil.userId ? <CancelarRascunho
            tipo="suporte" registroId={item.id} disabled={carregando}
            aoConcluir={(limpezaCompleta) => {
              setConsulta((atual) => atual?.registro.id === item.id ? null : atual);
              setAviso(limpezaCompleta ? "Rascunho cancelado." : "Rascunho cancelado; a remoção das fotos associadas será tentada novamente.");
              void queryClient.invalidateQueries({ queryKey: ["suportes", perfil.userId] });
            }} /> : null}
        </div>
        {consulta?.registro.id === item.id ? <DetalhesSuporte {...consulta} /> : null}
      </section>;
    })}
  </div>;
}

function FormularioSuporte({ editor, userId, voltar }: { editor: Editor; userId: string; voltar: (aviso?: string) => void }) {
  const { abrangenciaGlobalTeste } = useMeuNucleo();
  const anterior = typeof editor === "string" ? undefined : editor;
  const [id, setId] = useState(anterior?.registro.id ?? null);
  const [versao, setVersao] = useState(anterior?.registro.versao_atual ?? 0);
  const [etapa, setEtapa] = useState(0);
  const [questionarioIniciado, setQuestionarioIniciado] = useState(false);
  const [tipo, setTipo] = useState<TipoSuporte | "">(anterior?.registro.tipo ?? "");
  const [tipoPendente, setTipoPendente] = useState<TipoSuporte | "" | null>(null);
  const [municipio, setMunicipio] = useState(anterior?.registro.municipio ?? "");
  const [ano, setAno] = useState(anterior?.registro.ano_referencia?.toString() ?? "");
  const [identificacao, setIdentificacao] = useState<RespostasSuporte>(anterior?.detalhe.respostas.identificacao ?? {});
  const [especificas, setEspecificas] = useState<RespostasSuporte>(anterior?.detalhe.respostas.especificas ?? {});
  const [cadernoCampo, setCadernoCampo] = useState(anterior?.detalhe.respostas.cadernoCampo ?? "");
  const [participantes, setParticipantes] = useState<SelecaoParticipantes>(anterior ? selecaoParticipantesDeRegistro(
    anterior.registro.forma_realizacao, anterior.registro.participantes_identificacao,
    anterior.registro.conector_participante_id,
    (anterior.registro as typeof anterior.registro & { participantes_adicionais_ids?: string[] }).participantes_adicionais_ids,
    userId,
  ) : selecaoInicial);
  const [participantesConhecidos] = useState(() => conhecidosParticipantesDeRegistro(anterior?.registro.participantes_identificacao));
  const [aviso, setAviso] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [erroParticipacao, setErroParticipacao] = useState<string>();
  const [restauracao, setRestauracao] = useState<"pendente" | "carregando" | "pronta">(
    anterior?.registro.evidencias_ids.length ? "pendente" : "pronta",
  );
  const guard = useRef(false);
  const chaveCadastro = useRef(anterior?.registro.chave_cadastro);
  const operacao = useRef<{ conteudo: string; chave: string } | null>(null);
  const evidencias = useEvidenciasFotograficas();
  const perguntas = tipo ? perguntasPorTipoDeSuporte[tipo] : [];
  const ajustando = anterior?.registro.status === "ajustes_solicitados";

  async function restaurar() {
    if (!anterior || restauracao !== "pendente") return;
    setRestauracao("carregando");
    setAviso("");
    try {
      await evidencias.restaurar(anterior.registro.evidencias_ids);
      setRestauracao("pronta");
    } catch {
      setAviso("Não foi possível recuperar as fotos do cadastro. Tente novamente.");
      setRestauracao("pendente");
    }
  }

  function trocarTipo(novo: TipoSuporte | "") {
    setTipo(novo);
    setEspecificas({});
    setTipoPendente(null);
  }

  async function salvar(enviar: boolean) {
    if (guard.current || restauracao !== "pronta") return;
    setAviso("");
    // A forma é a chave estrutural do registro (individual/dupla), persistida
    // como enum NOT NULL; ela precisa ser definida até mesmo no rascunho.
    if (!participantes.forma) {
      setErroParticipacao("Selecione a forma de realização.");
      setEtapa(0);
      return;
    }
    const problema = erroParticipantes(participantes, userId);
    setErroParticipacao(problema);
    if (problema || !participantes.forma) { setEtapa(0); return; }
    if ((ano && !/^[1-9][0-9]{3}$/.test(ano)) || (enviar && (!municipio || !ano || !tipo
      || perguntasGerais.some((pergunta) => !completa(pergunta, identificacao[pergunta.id]))))) {
      setEtapa(0);
      setAviso("Confira a identificação geral e o ano de referência.");
      return;
    }
    if (enviar && perguntas.some((pergunta) => !completa(pergunta, especificas[pergunta.id]))) {
      setEtapa(1);
      setAviso("Preencha o questionário específico e os campos de especificação.");
      return;
    }
    const cadernoValido = !enviar || Boolean(cadernoCampo.trim());
    const fotosValidas = evidencias.validar(enviar, true, enviar);
    if (!cadernoValido) setAviso("Preencha Observações Finais (Caderno de Campo) antes de salvar o cadastro.");
    if (!cadernoValido || !fotosValidas) { setEtapa(2); return; }
    guard.current = true;
    setOcupado(true);
    try {
      chaveCadastro.current ??= criarUuid();
      const dados = {
        p_id: id, p_chave_cadastro: chaveCadastro.current, p_forma: participantes.forma,
        p_participantes: participantes.forma === "dupla" ? idsDaSelecao(participantes) : [],
        p_tipo: tipo || null, p_municipio: municipio || null, p_ano: ano ? Number(ano) : null,
        p_respostas: { identificacao, especificas, cadernoCampo }, p_versao_catalogo: versaoCatalogoSuporte,
        p_evidencias: await evidencias.enviar(), p_enviar: enviar, p_versao_esperada: versao,
      };
      const conteudo = JSON.stringify(dados);
      if (operacao.current?.conteudo !== conteudo) operacao.current = { conteudo, chave: criarUuid() };
      const { data, error } = await supabase.rpc("salvar_mapeamento_suporte", { ...dados, p_chave_operacao: operacao.current.chave });
      if (error || !data) {
        setAviso(error?.code === "PGRST202" ? "O cadastro de suporte ainda não está disponível neste ambiente."
          : error?.code === "PT409" && error.message.startsWith("Já existe um cadastro") ? error.message
          : error?.code === "PT409" ? "O cadastro mudou de situação. Consulte a versão atual antes de reenviar."
          : error?.code === "PT403" ? "Seu perfil não pode gravar este cadastro."
          : error?.code === "P0001" ? error.message : "Não foi possível gravar o cadastro. Seus dados foram mantidos.");
      } else if (enviar) voltar("Cadastro enviado para avaliação da Coordenação.");
      else { setId(data); setVersao(versao + 1); setAviso("Rascunho salvo."); }
    } catch (erro) {
      setAviso(erro instanceof Error ? erro.message : "Não foi possível gravar o cadastro.");
    } finally {
      guard.current = false;
      setOcupado(false);
    }
  }

  return <div className="min-w-0 space-y-5">
    {ajustando && anterior?.detalhe.revisoes[0]?.comentario ? <p role="status" className="panel rounded-lg p-3">
      Ajustes solicitados: {anterior.detalhe.revisoes[0].comentario}</p> : null}
    {aviso ? <p role="status" className="panel rounded-lg p-3 text-sm">{aviso}</p> : null}
    <QuestionarioFluxo
      titulo="Mapeamento de Suporte"
      descricao="Identificação geral, questionário específico e evidências fotográficas."
      pontosXp={abrangenciaGlobalTeste ? null : xpSuporte}
      instrucoes={(
        <ul className="list-disc space-y-1 pl-5">
          <li>{identificacaoSuporte.instrucao}</li>
        </ul>
      )}
      etapas={etapas}
      etapa={etapa}
      iniciado={questionarioIniciado}
      aoIniciar={() => setQuestionarioIniciado(true)}
      aoSelecionarEtapa={setEtapa}
      aoVoltar={() => voltar()}
      desabilitadaEtapa={(id) => id === 1 && !tipo}
      acaoRascunho={!ajustando ? <Button type="button" variant="outline" disabled={ocupado || restauracao !== "pronta"} onClick={() => void salvar(false)}>Salvar rascunho</Button> : null}
      acaoFinal={<Button type="button" disabled={ocupado || restauracao !== "pronta"} onClick={() => void salvar(true)}>{ajustando ? "Reenviar para avaliação" : "Enviar para avaliação"}</Button>}
      textoFinalizar={ajustando ? "Reenviar para avaliação" : "Enviar para avaliação"}
      ocupado={ocupado}
    >
    <section className="panel min-w-0 space-y-4 rounded-lg p-4 sm:p-6">
      <h3 className="font-semibold">{etapas[etapa]}</h3>
      <fieldset disabled={ocupado} className="min-w-0 space-y-4">
        {etapa === 0 ? <>
          <ParticipantesAtividade valor={participantes} participantesConhecidos={participantesConhecidos} aoAlterar={(valor) => { setParticipantes(valor); setErroParticipacao(undefined); }}
            ocupado={ocupado} responsavelId={userId} erro={erroParticipacao} />
          <div className="grid min-w-0 gap-3 sm:grid-cols-2">
            <label className="space-y-1 text-sm font-medium"><span>{identificacaoSuporte.municipio}</span><select className={campo} value={municipio} onChange={(e) => setMunicipio(e.target.value)}>
              <option value="">Selecione</option>{municipiosES.map(({ nome }) => <option key={nome}>{nome}</option>)}</select></label>
            <label className="space-y-1 text-sm font-medium"><span>{identificacaoSuporte.ano}</span>
              <input className={campo} inputMode="numeric" maxLength={4} value={ano} onChange={(e) => setAno(e.target.value)} /></label>
          </div>
          <fieldset className="space-y-2"><legend className="text-sm font-medium">{identificacaoSuporte.tipo}</legend>
            <div className="grid gap-2 sm:grid-cols-2">{tiposSuporte.map(({ id: item, rotulo: nome }) =>
              <label key={item} className="flex min-h-11 items-center gap-2 rounded-md border border-border px-3 text-sm">
                <input type="radio" name="tipo-suporte" checked={tipo === item} onChange={() => {
                  if (Object.values(especificas).some((v) => v.some((resposta) => typeof resposta === "string" ? resposta.trim() : true))) setTipoPendente(item);
                  else trocarTipo(item);
                }} />{nome}
              </label>)}</div>
          </fieldset>
          {perguntasGerais.map((p) => <QuestaoSuporte key={p.id} pergunta={p} valor={identificacao[p.id]}
            gravar={(v) => setIdentificacao((atual) => ({ ...atual, [p.id]: v }))} />)}
        </> : null}
        {etapa === 1 && tipo ? <>
          {orientacoesEspecificasSuporte[tipo] ? <p className="text-sm text-muted-foreground">{orientacoesEspecificasSuporte[tipo]}</p> : null}
          {perguntas.map((p, i) => <div key={p.id} className="rounded-md border border-border p-3">
            <p className="mb-2 text-xs text-muted-foreground">Pergunta {i + 1}</p>
            <QuestaoSuporte pergunta={p} valor={especificas[p.id]} gravar={(v) => setEspecificas((atual) => ({ ...atual, [p.id]: v }))} />
          </div>)}
        </> : null}
        {etapa === 2 ? <>
          <label className="block space-y-1 text-sm font-medium" htmlFor="suporte-caderno-campo">Observações Finais (Caderno de Campo) (obrigatório)
            <textarea id="suporte-caderno-campo" className={campo} rows={4} maxLength={10000} required value={cadernoCampo} onChange={(evento) => setCadernoCampo(evento.target.value)} />
          </label>
          {restauracao === "pronta" ? <EvidenciasFotograficas fotos={evidencias.fotos}
          aoAlterar={evidencias.alterar} exigirFonte ocupado={ocupado} progresso={evidencias.progresso} erro={evidencias.erro} />
          : <Button type="button" variant="outline" disabled={restauracao === "carregando"} onClick={() => void restaurar()}>
            {restauracao === "carregando" ? "Carregando fotos…" : "Carregar fotos do cadastro"}</Button>}
        </> : null}
      </fieldset>
    </section>
    </QuestionarioFluxo>
    <AlertDialog open={tipoPendente !== null} onOpenChange={(aberto) => { if (!aberto) setTipoPendente(null); }}>
      <AlertDialogContent className="max-w-[calc(100%-2rem)] sm:max-w-md">
        <AlertDialogTitle>Alterar tipo de suporte?</AlertDialogTitle>
        <AlertDialogDescription>As respostas do questionário atual serão descartadas. A identificação geral e as fotos serão preservadas.</AlertDialogDescription>
        <AlertDialogCancel>Manter tipo atual</AlertDialogCancel>
        <AlertDialogAction onClick={() => { if (tipoPendente !== null) trocarTipo(tipoPendente); }}>Alterar tipo e descartar respostas</AlertDialogAction>
      </AlertDialogContent>
    </AlertDialog>
  </div>;
}
