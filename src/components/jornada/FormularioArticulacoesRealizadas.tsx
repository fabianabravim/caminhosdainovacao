import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogOverlay, DialogPortal } from "@/components/ui/dialog";
import { EvidenciasFotograficas, ConsultarEvidenciasFotograficas } from "@/components/jornada/EvidenciasFotograficas";
import { useEvidenciasFotograficas } from "@/hooks/use-evidencias-fotograficas";
import { useMeuNucleo, type ResultadoRegistro } from "@/context/meuNucleoBase";
import { municipiosES } from "@/lib/municipiosES";
import { supabase } from "@/integrations/supabase/client";
import { criarUuid } from "@/lib/uuid";
import type { AtividadeRegistrada } from "@/types";
import { camposArticulacao, categoriasArticulacao, lerPesquisadores, missaoArticulacoesRealizadasId, obterTituloArticulacao, rotuloPesquisador, titulosArticulacao, tituloExigeEspecificacao, validarArticulacao, type CategoriaArticulacao, type CampoArticulacao, type PesquisadorArticulacao } from "@/data/articulacoesRealizadas";
import { listarResponsaveisEntrevistaOuvir } from "@/lib/ouvir.functions";
import type { ConectorResponsavelOuvir } from "@/data/participantesOuvir";

const BUCKET_DOCUMENTOS = "ouvir-documentos";
const MAX_BYTES_DOCUMENTO = 10 * 1024 * 1024;
const classeDialog = "panel fixed left-1/2 top-1/2 z-50 max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-3xl -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-xl p-4 shadow-xl sm:p-6";
const campo = "mt-1 min-h-11 w-full rounded-md border border-border bg-surface px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary";
type Respostas = Record<string, string | string[]>;

function texto(respostas: Respostas, id: string) { return typeof respostas[id] === "string" ? respostas[id] as string : ""; }
function lista(respostas: Respostas, id: string) { return Array.isArray(respostas[id]) && (respostas[id] as unknown[]).every((item) => typeof item === "string") ? respostas[id] as string[] : []; }
function rotuloArquivo(nome: string) { return nome.replace(/[^\p{L}\p{N}._-]+/gu, "-").replace(/^-+|-+$/g, "").slice(0, 100) || "anexo.pdf"; }

const descricaoCategorias: Record<CategoriaArticulacao, string> = {
  "Logística": "Atividades de apoio logístico necessárias para a execução do projeto, como transporte de equipamentos, materiais, insumos, organização de deslocamentos, armazenamento, montagem de estande e apoio de campo.",
  "Reunião": "Reuniões de equipe, parceiros, instituições financiadoras, stakeholders, comitês técnicos e outros atores.",
  "Divulgação em meios de comunicação / Artigo científico": "Publicações, entrevistas, matérias, posts, artigos científicos, releases ou qualquer ação de comunicação sobre o projeto.",
  "Participação em feiras e eventos": "Participação como expositor, palestrante, ouvinte ou organizador em feiras, congressos, seminários, workshops, demonstrações etc.",
  "Outros": "Atividades que não se enquadram nas categorias anteriores, como visitas técnicas, capacitações, mentorias, oficinas e ações de propriedade intelectual.",
};

function Campo({ config, respostas, alterar }: { config: CampoArticulacao; respostas: Respostas; alterar: (id: string, valor: string) => void }) {
  if (config.condicao && texto(respostas, config.condicao.campo) !== config.condicao.valor) return null;
  if (config.tipo === "opcoes") return <fieldset className="space-y-2"><legend className="text-sm font-medium">{config.label}</legend><div className="flex flex-wrap gap-2">{config.opcoes?.map((opcao, indice) => <label key={opcao} className="flex min-h-11 items-center gap-2 rounded-md border border-border px-3 text-sm"><input type="radio" name={config.id} value={opcao} checked={texto(respostas, config.id) === opcao} onChange={() => alterar(config.id, opcao)} />{opcao}</label>)}</div></fieldset>;
  if (config.tipo === "municipio") return <label className="block text-sm font-medium" htmlFor={`art-${config.id}`}>{config.label}<select id={`art-${config.id}`} className={campo} value={texto(respostas, config.id)} onChange={(evento) => alterar(config.id, evento.target.value)}><option value="">Selecione um município</option>{municipiosES.map((municipio) => <option key={municipio.nome} value={municipio.nome}>{municipio.nome}</option>)}</select></label>;
  if (config.tipo === "data") return <label className="block text-sm font-medium" htmlFor={`art-${config.id}`}>{config.label}<input id={`art-${config.id}`} type="date" className={campo} value={texto(respostas, config.id)} onChange={(evento) => alterar(config.id, evento.target.value)} /></label>;
  if (config.tipo === "longo") return <label className="block text-sm font-medium" htmlFor={`art-${config.id}`}>{config.label}<textarea id={`art-${config.id}`} className={campo} rows={3} maxLength={10000} value={texto(respostas, config.id)} onChange={(evento) => alterar(config.id, evento.target.value)} /></label>;
  return <label className="block text-sm font-medium" htmlFor={`art-${config.id}`}>{config.label}<input id={`art-${config.id}`} className={campo} maxLength={5000} value={texto(respostas, config.id)} onChange={(evento) => alterar(config.id, evento.target.value)} /></label>;
}

function PesquisadoresSelecionados({
  selecionados,
  conectores,
  carregando,
  erro,
  aoAlterar,
  aoTentarNovamente,
}: {
  selecionados: PesquisadorArticulacao[];
  conectores: ConectorResponsavelOuvir[];
  carregando: boolean;
  erro: boolean;
  aoAlterar: (proximos: string[]) => void;
  aoTentarNovamente: () => void;
}) {
  const opcoes: PesquisadorArticulacao[] = conectores.map((conector) => ({ ...conector, tipo: conector.tipo ?? "perfil" }));
  for (const anterior of selecionados) {
    if (!opcoes.some(({ id }) => id === anterior.id)) opcoes.push(anterior);
  }

  return <fieldset aria-required="true" className="space-y-2" aria-describedby="art-pesquisadores-ajuda">
    <legend className="text-sm font-medium">Quais pesquisadores do projeto participaram da atividade? <span className="text-destructive" aria-hidden="true">*</span></legend>
    <p id="art-pesquisadores-ajuda" className="text-xs text-muted-foreground">Selecione um ou mais Conectores cadastrados. A lista inclui autorizações ativas que ainda aguardam o primeiro acesso.</p>
    {carregando ? <p role="status" className="text-sm text-muted-foreground">Carregando Conectores autorizados…</p> : null}
    {erro ? <p role="alert" className="text-sm text-destructive">Não foi possível carregar os Conectores autorizados. <button type="button" className="underline" onClick={aoTentarNovamente}>Tentar novamente</button></p> : null}
    {!carregando && !erro && !opcoes.length ? <p role="status" className="text-sm text-muted-foreground">Nenhum Conector autorizado disponível.</p> : null}
    <div className="grid gap-2 sm:grid-cols-2">
      {opcoes.map((conector) => {
        const marcado = selecionados.some(({ id }) => id === conector.id);
        const nome = rotuloPesquisador(conector);
        return <label key={`${conector.tipo ?? "perfil"}-${conector.id}`} className="flex min-h-11 items-start gap-2 rounded-md border border-border px-3 py-2 text-sm">
          <input type="checkbox" className="mt-1" checked={marcado} value={conector.id} onChange={(evento) => {
            const proximos = evento.target.checked
              ? [...selecionados, conector]
              : selecionados.filter(({ id }) => id !== conector.id);
            aoAlterar(proximos.map((item) => JSON.stringify(item)));
          }} />
          <span>{nome}</span>
        </label>;
      })}
    </div>
  </fieldset>;
}

export function FormularioArticulacoesRealizadas({ rascunho, origem, onClose }: { rascunho?: AtividadeRegistrada; origem: HTMLElement | null; onClose: () => void }) {
  const { perfil, registrarAtividade } = useMeuNucleo();
  const carregarConectores = useServerFn(listarResponsaveisEntrevistaOuvir);
  const consultaConectores = useQuery({
    queryKey: ["responsaveis-entrevista-ouvir", perfil.userId],
    queryFn: () => carregarConectores(),
    staleTime: 60_000,
  });
  const respostasIniciais: Respostas = {
    ...((rascunho?.dadosEspecificos ?? {}) as Respostas),
    cadernoCampo: texto((rascunho?.dadosEspecificos ?? {}) as Respostas, "cadernoCampo"),
  };
  const [respostas, setRespostas] = useState<Respostas>(respostasIniciais);
  const [arquivos, setArquivos] = useState<File[]>([]);
  const [idRascunho, setIdRascunho] = useState(rascunho?.id);
  const [resultado, setResultado] = useState<ResultadoRegistro | null>(null);
  const [erro, setErro] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [descartar, setDescartar] = useState(false);
  const fotos = useEvidenciasFotograficas();
  const [carregandoFotos, setCarregandoFotos] = useState(Boolean(rascunho?.evidenciasIds?.length));
  const [falhaFotos, setFalhaFotos] = useState(false);
  const categoria = texto(respostas, "categoria") as CategoriaArticulacao | "";
  const pesquisadores = lerPesquisadores(respostas["pesquisadores"]);
  const titulo = useMemo(() => "Articulações Realizadas", []);

  useEffect(() => {
    if (!rascunho?.evidenciasIds?.length) return;
    void fotos.restaurar(rascunho.evidenciasIds).catch(() => setFalhaFotos(true)).finally(() => setCarregandoFotos(false));
  }, [rascunho, fotos.restaurar]);

  useEffect(() => {
    if (!rascunho?.evidenciasIds?.length) return;
    void fotos.restaurar(rascunho.evidenciasIds).catch(() => setFalhaFotos(true)).finally(() => setCarregandoFotos(false));
  }, [rascunho, fotos.restaurar]);

  const alterar = (id: string, valor: string) => setRespostas((atual) => ({ ...atual, [id]: valor }));
  const categoriaCampos = categoria ? camposArticulacao[categoria] : [];
  const alterado = JSON.stringify(respostas) !== JSON.stringify(respostasIniciais) || arquivos.length > 0 || fotos.fotos.some((foto) => foto.arquivo);
  const fechar = () => { if (!resultado && alterado) setDescartar(true); else onClose(); };

  const criarDados = (dados: Respostas, evidenciasIds: string[]) => {
    const categoriaAtual = texto(dados, "categoria") as CategoriaArticulacao;
    const municipio = texto(dados, "municipio");
    const data = texto(dados, "data") || rascunho?.data || new Date().toISOString().slice(0, 10);
    const tituloAtividade = obterTituloArticulacao(categoriaAtual, dados);
    const descricao = texto(dados, "descricao_apoio_logistico") || texto(dados, "assuntos_abordados") || texto(dados, "assuntos_divulgacao") || texto(dados, "assuntos_evento") || texto(dados, "descricao_detalhada") || `Registro de ${categoriaAtual}`;
    return {
      tipoId: "articulacoes_realizadas", missaoId: missaoArticulacoesRealizadasId, dadosEspecificos: dados,
      data, municipio, local: texto(dados, "local_presencial") || texto(dados, "plataforma_virtual"),
      titulo: categoriaAtual ? `${categoriaAtual}: ${tituloAtividade || categoriaAtual}`.slice(0, 500) : "Rascunho",
      descricao: categoriaAtual ? descricao : "",
      atores: lerPesquisadores(dados["pesquisadores"]).map(rotuloPesquisador).join("; "),
      resultados: texto(dados, "deliberacoes") || texto(dados, "contatos_gerados"),
      observacoes: texto(dados, "cadernoCampo"),
      localizacao: "", evidenciasIds,
    };
  };

  const enviar = async (evento: React.FormEvent<HTMLFormElement>) => {
    evento.preventDefault();
    if (ocupado || carregandoFotos || falhaFotos) return;
    const submitter = (evento.nativeEvent as SubmitEvent).submitter;
    const salvarRascunho = submitter instanceof HTMLButtonElement && submitter.getAttribute("value") === "rascunho";
    const problema = salvarRascunho ? undefined : validarArticulacao(categoria, respostas);
    if (problema) { setErro(problema); return; }
    if (arquivos.some((arquivo) => arquivo.type !== "application/pdf" || !arquivo.name.toLowerCase().endsWith(".pdf"))) {
      setErro("Selecione documentos em formato PDF."); return;
    }
    if (arquivos.some((arquivo) => arquivo.size > MAX_BYTES_DOCUMENTO)) {
      setErro("Cada documento PDF deve ter até 10 MB."); return;
    }
    const cadernoValido = Boolean(texto(respostas, "cadernoCampo").trim());
    const fotosValidas = fotos.validar(!salvarRascunho, false, !salvarRascunho);
    if (!cadernoValido) setErro("Preencha Observações Finais (Caderno de Campo) antes de salvar o registro.");
    if ((!salvarRascunho && !cadernoValido) || !fotosValidas) return;
    setOcupado(true); setErro("");
    try {
      const evidenciasIds = await fotos.enviar();
      let atual = respostas;
      let atividadeId = idRascunho;
      if (arquivos.length && !atividadeId) {
        const criado = await registrarAtividade(criarDados(atual, evidenciasIds), { rascunho: true });
        atividadeId = criado.atividade.id;
        setIdRascunho(atividadeId);
      }
      if (arquivos.length && atividadeId) {
        const paths = lista(atual, "anexos_documentos_caminhos");
        const nomes = lista(atual, "anexos_documentos_nomes");
        const pendentes = [...arquivos];
        for (const arquivo of pendentes) {
          const nomeSeguro = `${criarUuid()}-${rotuloArquivo(arquivo.name)}`;
          const caminho = `${perfil.userId}/atividades/${atividadeId}/${nomeSeguro}`;
          const { error: erroUpload } = await supabase.storage.from(BUCKET_DOCUMENTOS).upload(caminho, arquivo, { contentType: "application/pdf", upsert: false });
          if (erroUpload) throw new Error("Não foi possível anexar um documento PDF.");
          paths.push(caminho); nomes.push(arquivo.name);
          atual = { ...atual, anexos_documentos_caminhos: paths, anexos_documentos_nomes: nomes };
          setRespostas(atual);
          setArquivos((antes) => antes.filter((item) => item !== arquivo));
        }
      }
      const salvo = await registrarAtividade(criarDados(atual, evidenciasIds), { rascunho: salvarRascunho, ...(atividadeId ? { id: atividadeId } : {}) });
      setIdRascunho(salvo.atividade.id);
      setResultado(salvo);
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : "Não foi possível salvar esta atividade.");
    } finally { setOcupado(false); }
  };

  return <>
    <Dialog open onOpenChange={(aberto) => { if (!aberto) fechar(); }}>
      <DialogPortal><DialogOverlay className="bg-brand-dark/40" />
        <DialogPrimitive.Content className={classeDialog} onOpenAutoFocus={(evento) => { evento.preventDefault(); document.querySelector<HTMLElement>("#articulacao-categoria")?.focus(); }} onCloseAutoFocus={(evento) => { evento.preventDefault(); origem?.focus(); }} onEscapeKeyDown={(evento) => { evento.preventDefault(); fechar(); }}>
          <DialogPrimitive.Title className="font-display text-xl font-semibold">{resultado ? (resultado.atividade.status === "rascunho" ? "Rascunho salvo" : "Atividade enviada") : titulo}</DialogPrimitive.Title>
          <DialogPrimitive.Description className="mt-1 text-sm text-muted-foreground">{resultado ? "O registro pode ser acompanhado em Minhas atividades." : "Registre uma atividade realizada pelo projeto, selecione sua categoria e preencha os campos correspondentes."}</DialogPrimitive.Description>
          {resultado ? <div className="mt-5 space-y-4"><p>Situação: {resultado.atividade.status === "rascunho" ? "Rascunho" : "Em validação"}.</p><Button onClick={onClose}>Concluir</Button></div> : <form noValidate className="mt-5 space-y-4" onSubmit={(evento) => void enviar(evento)}>
            <label className="block text-sm font-medium" htmlFor="articulacao-categoria">Categoria da atividade<select id="articulacao-categoria" className={campo} value={categoria} onChange={(evento) => {
              const novaCategoria = evento.target.value;
              setRespostas((atual) => ({
                categoria: novaCategoria,
                ...(atual["pesquisadores"] !== undefined ? { pesquisadores: atual["pesquisadores"]! } : {}),
                ...(atual["cadernoCampo"] !== undefined ? { cadernoCampo: atual["cadernoCampo"]! } : {}),
                ...(atual["anexos_documentos_caminhos"] !== undefined ? { anexos_documentos_caminhos: atual["anexos_documentos_caminhos"]! } : {}),
                ...(atual["anexos_documentos_nomes"] !== undefined ? { anexos_documentos_nomes: atual["anexos_documentos_nomes"]! } : {}),
              }));
            }}><option value="">Selecione uma categoria</option>{categoriasArticulacao.map((item) => <option key={item} value={item}>{item}</option>)}</select></label>
            {categoria ? <>
              <p className="rounded-md bg-muted/50 p-3 text-sm text-muted-foreground">{descricaoCategorias[categoria]}</p>
              <label className="block text-sm font-medium" htmlFor="art-titulo-atividade">Título da atividade (obrigatório)
                {categoria === categoriasArticulacao[4] ? (
                  <input id="art-titulo-atividade" className={campo} required maxLength={500} value={texto(respostas, "titulo_atividade")} onChange={(evento) => alterar("titulo_atividade", evento.target.value)} />
                ) : (
                  <select id="art-titulo-atividade" className={campo} required value={texto(respostas, "titulo_atividade")} onChange={(evento) => setRespostas((atual) => ({ ...atual, titulo_atividade: evento.target.value, titulo_personalizado: "" }))}>
                    <option value="">Selecione um título</option>
                    {titulosArticulacao[categoria].map((opcao) => <option key={opcao} value={opcao}>{opcao}</option>)}
                  </select>
                )}
              </label>
              {categoria !== categoriasArticulacao[4] && tituloExigeEspecificacao(texto(respostas, "titulo_atividade")) ? (
                <label className="block text-sm font-medium" htmlFor="art-titulo-personalizado">Especifique o título (obrigatório)
                  <input id="art-titulo-personalizado" className={campo} required maxLength={500} value={texto(respostas, "titulo_personalizado")} onChange={(evento) => alterar("titulo_personalizado", evento.target.value)} />
                </label>
              ) : null}
              {categoriaCampos.map((config) => <Campo key={config.id} config={config} respostas={respostas} alterar={alterar} />)}
              <PesquisadoresSelecionados
                selecionados={pesquisadores}
                conectores={consultaConectores.data ?? []}
                carregando={consultaConectores.isPending}
                erro={consultaConectores.isError}
                aoAlterar={(proximos) => setRespostas((atual) => ({ ...atual, pesquisadores: proximos }))}
                aoTentarNovamente={() => void consultaConectores.refetch()}
              />
              <label className="block text-sm font-medium" htmlFor="art-caderno-campo">Observações Finais (Caderno de Campo) (obrigatório)<textarea id="art-caderno-campo" className={campo} rows={4} maxLength={10000} value={texto(respostas, "cadernoCampo")} onChange={(evento) => alterar("cadernoCampo", evento.target.value)} /></label>
              <section className="space-y-3 rounded-lg border border-border p-3"><h3 className="text-sm font-semibold">Anexos e evidências</h3><label className="block text-sm font-medium" htmlFor="art-documentos">Anexar documentos em PDF (até 10 MB cada, opcional)<input id="art-documentos" className="mt-2 block min-h-11 w-full text-sm" type="file" accept="application/pdf,.pdf" multiple disabled={ocupado} onChange={(evento) => { const novos = Array.from(evento.target.files ?? []); evento.target.value = ""; setArquivos((atuais) => [...atuais, ...novos]); }} /></label>
                {arquivos.length ? <ul className="list-inside list-disc text-xs">{arquivos.map((arquivo, indice) => <li key={`${arquivo.name}-${indice}`}>{arquivo.name}</li>)}</ul> : null}
                <EvidenciasFotograficas fotos={fotos.fotos} aoAlterar={fotos.alterar} ocupado={ocupado || carregandoFotos || falhaFotos} progresso={fotos.progresso} erro={fotos.erro} />
              </section>
            </> : null}
            {falhaFotos ? <p role="alert" className="text-sm text-destructive">Não foi possível recuperar as imagens deste rascunho.</p> : null}
            {erro ? <p role="alert" className="text-sm text-destructive">{erro}</p> : null}
            <div className="flex flex-col gap-2 sm:flex-row sm:justify-end"><Button type="button" variant="outline" disabled={ocupado} onClick={fechar}>Cancelar</Button><Button type="submit" value="rascunho" variant="outline" disabled={ocupado}>Salvar rascunho</Button><Button type="submit" disabled={ocupado || !categoria}>{ocupado ? "Salvando…" : "Enviar para revisão"}</Button></div>
          </form>}
        </DialogPrimitive.Content>
      </DialogPortal>
    </Dialog>
    <AlertDialog open={descartar} onOpenChange={setDescartar}><AlertDialogContent><AlertDialogTitle>Descartar preenchimento?</AlertDialogTitle><AlertDialogDescription>As respostas ainda não salvas serão perdidas.</AlertDialogDescription><div className="flex justify-end gap-2"><AlertDialogCancel>Continuar preenchendo</AlertDialogCancel><AlertDialogAction onClick={onClose}>Descartar</AlertDialogAction></div></AlertDialogContent></AlertDialog>
  </>;
}

function DocumentoArticulacao({ caminho, nome }: { caminho: string; nome: string }) {
  const [url, setUrl] = useState("");
  const [erro, setErro] = useState("");
  async function abrir() {
    const { data, error } = await supabase.storage.from(BUCKET_DOCUMENTOS).createSignedUrl(caminho, 60);
    if (error || !data?.signedUrl) setErro("Não foi possível abrir este documento.");
    else setUrl(data.signedUrl);
  }
  return <li className="break-words">{url ? <a className="text-primary underline" href={url} target="_blank" rel="noreferrer">{nome}</a> : <button type="button" className="text-primary underline" onClick={() => void abrir()}>{nome}</button>}{erro ? <span role="alert" className="ml-2 text-xs text-destructive">{erro}</span> : null}</li>;
}

export function RespostasArticulacao({ atividade }: { atividade: AtividadeRegistrada }) {
  if (atividade.missaoId !== missaoArticulacoesRealizadasId) return null;
  const respostas = (atividade.dadosEspecificos ?? {}) as Respostas;
  const categoria = texto(respostas, "categoria");
  const camposCategoria = camposArticulacao[categoria as CategoriaArticulacao] ?? [];
  const nomes = lista(respostas, "anexos_documentos_nomes");
  const caminhos = lista(respostas, "anexos_documentos_caminhos");
  return <section className="col-span-full mt-3 border-t border-border pt-3"><h5 className="font-semibold">Articulações Realizadas — {categoria || "Atividade"}</h5><dl className="mt-2 space-y-2">{[...camposCategoria.map(({ id, label }) => ({ id, label })), { id: "pesquisadores", label: "Quais pesquisadores do projeto participaram da atividade?" }].map(({ id, label }) => {
    const valor = id === "pesquisadores"
      ? lerPesquisadores(respostas[id]).map(rotuloPesquisador).join(", ")
      : Array.isArray(respostas[id]) ? (respostas[id] as string[]).join(", ") : texto(respostas, id);
    return <div key={id}><dt className="text-xs font-semibold text-muted-foreground">{label}</dt><dd className="whitespace-pre-wrap break-words text-sm">{valor || "—"}</dd></div>;
  })}</dl>
    {caminhos.length ? <div className="mt-3"><h6 className="text-sm font-semibold">Documentos anexados</h6><ul className="mt-1 list-inside list-disc text-sm">{caminhos.map((caminho, indice) => <DocumentoArticulacao key={`${caminho}-${indice}`} caminho={caminho} nome={nomes[indice] ?? "Documento PDF"} />)}</ul></div> : null}
    <ConsultarEvidenciasFotograficas ids={atividade.evidenciasIds ?? []} />
  </section>;
}
