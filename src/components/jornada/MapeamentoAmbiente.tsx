import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, ArrowRight, Check, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConsultarEvidenciasFotograficas, EvidenciasFotograficas } from "./EvidenciasFotograficas";
import { DetalhesParticipantesAtividade, ParticipantesAtividade } from "./ParticipantesAtividade";
import { ConteudoRespostas } from "./ConteudoRespostasMapeamento";
import { erroParticipantes, selecaoInicial, type SelecaoParticipantes } from "@/lib/participantesAtividade";
import { useEvidenciasFotograficas } from "@/hooks/use-evidencias-fotograficas";
import { criarUuid } from "@/lib/uuid";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { municipiosES } from "@/lib/municipiosES";
import { useMeuNucleo } from "@/context/meuNucleoBase";
import { listarResponsaveisEntrevistaOuvir } from "@/lib/ouvir.functions";
import {
  conferirRespostasEspecificas,
  instrucoesPreenchimento,
  orientacaoObservacoes,
  perguntasPorTipo,
  tiposAmbiente,
  validarPerguntas,
  type OpcaoPergunta,
  type PerguntaMapeamento,
  type TipoAmbiente,
} from "@/data/mapeamentoAmbiente";
import {
  consultarAcessoMapeamento,
  listarMeusMapeamentos,
  obterMeuMapeamento,
  salvarMapeamentoAmbiente,
} from "@/lib/mapeamentoAmbiente.functions";
import type { Json } from "@/integrations/supabase/types";

type Identificacao = typeof identificacaoVazia;
type Respostas = Record<string, Json>;
type RespostasCompletas = {
  identificacao: Identificacao;
  especificas: Respostas;
  observacoes: string;
};
type MapeamentoResumo = Awaited<ReturnType<typeof listarMeusMapeamentos>>["mapeamentos"][number];
type MapeamentoConsulta = Awaited<ReturnType<typeof obterMeuMapeamento>>;
type Etapa = 1 | 2 | 3;

const etapas: { id: Etapa; nome: string }[] = [
  { id: 1, nome: "Identificação geral" },
  { id: 2, nome: "Questionário específico" },
  { id: 3, nome: "Observações Finais (Caderno de Campo)" },
];

const classesCampo =
  "min-h-11 w-full rounded-md border border-border/80 bg-surface px-3.5 py-2.5 text-sm outline-none transition-[border-color,box-shadow] placeholder:text-muted-foreground/60 focus:border-primary focus:ring-2 focus:ring-primary/10";
const classesRotulo = "mb-1.5 block text-sm font-medium text-foreground";
const valoresPublico = [
  "Empresas (grande porte)",
  "Micro e pequenas empresas",
  "Startups",
  "ICTs/Universidades",
  "Governo",
  "Sociedade civil",
  "Público interno de um órgão",
  "Outro:",
];
const valoresFinanciamento = [
  "Recursos públicos (federal, estadual ou municipal)",
  "Patrocínio ou parceria com empresas privadas",
  "Receita própria (mensalidades, aluguéis, serviços)",
  "Editais de fomento (ex.: Fapes, Finep, CNPq)",
  "Outra:",
];
const valoresProdutos = [
  "Espaço físico (coworking, salas privativas, laboratórios)",
  "Mentoria e capacitação",
  "Apoio à gestão e modelagem de negócios",
  "Acesso a investidores e capital",
  "Serviços de propriedade intelectual e transferência de tecnologia",
  "Articulação de networking e eventos",
  "Programas de pré-incubação / aceleração",
  "Outros:",
];
const alternativasSemInformacao = ["Não sei informar", "Não se aplica"] as const;

const identificacaoVazia = {
  sigla: "",
  tipoOutro: "",
  endereco: "",
  anoInicio: "",
  objetivo: "",
  publicoAlvo: "",
  publicoAlvoOutro: "",
  mantenedor: "",
  fontesFinanciamento: "",
  fonteFinanciamentoOutra: "",
  produtosServicos: "",
  produtosServicosOutros: "",
};

function objetoJson(valor: Json | null | undefined): Record<string, Json> {
  return valor && typeof valor === "object" && !Array.isArray(valor)
    ? Object.fromEntries(Object.entries(valor).filter((entrada): entrada is [string, Json] => entrada[1] !== undefined))
    : {};
}

function texto(valor: Json | undefined) {
  return typeof valor === "string" ? valor : "";
}

function opcoesComComplemento(rotulos: string[], indiceComplementar: number): OpcaoPergunta[] {
  return rotulos.map((rotulo, indice) => ({
    valor: rotulo,
    rotulo,
    complemento: indice === indiceComplementar ? rotulo : undefined,
  }));
}

function ChoiceField({
  id,
  label,
  options,
  value,
  onChange,
  onDetailChange,
  detailValue,
  error,
  optional = false,
}: {
  id: string;
  label: string;
  options: OpcaoPergunta[];
  value: string;
  onChange: (value: string) => void;
  onDetailChange: (value: string) => void;
  detailValue: string;
  error?: string | undefined;
  optional?: boolean;
}) {
  const selected = options.find((option) => option.valor === value);
  return (
    <fieldset className="min-w-0 space-y-2">
      <legend className={classesRotulo}>
        {label}{" "}
        {optional ? <span className="font-normal text-muted-foreground">(opcional)</span> : null}
      </legend>
      <div className="grid gap-2 sm:grid-cols-2">
        {options.map((option) => (
          <label
            key={option.valor}
            className="flex min-h-11 min-w-0 cursor-pointer items-start gap-2.5 rounded-md border border-border/70 bg-surface/50 px-3 py-2.5 text-sm hover:bg-surface"
          >
            <input
              type="radio"
              name={id}
              value={option.valor}
              checked={value === option.valor}
              onChange={() => onChange(option.valor)}
              className="mt-0.5 h-4 w-4 shrink-0 accent-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              aria-invalid={Boolean(error)}
            />
            <span className="min-w-0 break-words">{option.rotulo}</span>
          </label>
        ))}
      </div>
      {selected?.complemento ? (
        <input
          className={classesCampo}
          aria-label={`Especifique: ${selected.rotulo}`}
          placeholder="Especifique"
          value={detailValue}
          onChange={(event) => onDetailChange(event.target.value)}
        />
      ) : null}
      <SemInformacao
        id={id}
        value={value}
        onChange={(proximo) => {
          onChange(proximo);
          onDetailChange("");
        }}
        alternativas={alternativasSemInformacao.filter(
          (item) => !options.some((option) => option.rotulo === item),
        )}
      />
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}

function PerguntaField({
  pergunta,
  respostas,
  atualizar,
  erro,
}: {
  pergunta: PerguntaMapeamento;
  respostas: Respostas;
  atualizar: (id: string, valor: Json) => void;
  erro?: string | undefined;
}) {
  const valor = respostas[pergunta.id];
  const detalheId = `${pergunta.id}_detalhe`;
  const valorDetalhe = texto(respostas[detalheId]);

  if (pergunta.tipo === "texto" || pergunta.tipo === "numero") {
    return (
      <div className="min-w-0 space-y-1.5">
        <label htmlFor={`campo-${pergunta.id}`} className={classesRotulo}>
          {pergunta.enunciado}{" "}
          {pergunta.opcional ? (
            <span className="font-normal text-muted-foreground">(opcional)</span>
          ) : null}
        </label>
        {pergunta.tipo === "texto" && pergunta.id.toLowerCase().includes("objetivo") ? (
          <textarea
            id={`campo-${pergunta.id}`}
            className={`${classesCampo} min-h-28 resize-y`}
            value={texto(valor)}
            onChange={(event) => atualizar(pergunta.id, event.target.value)}
            aria-invalid={Boolean(erro)}
          />
        ) : (
          <input
            id={`campo-${pergunta.id}`}
            type="text"
            inputMode={pergunta.tipo === "numero" ? "numeric" : undefined}
            disabled={
              pergunta.tipo === "numero" && alternativasSemInformacao.some((item) => item === valor)
            }
            className={classesCampo}
            value={texto(valor)}
            onChange={(event) => atualizar(pergunta.id, event.target.value)}
            aria-invalid={Boolean(erro)}
          />
        )}
        {pergunta.tipo === "numero" ? (
          <SemInformacao
            id={pergunta.id}
            value={texto(valor)}
            onChange={(value) => {
              atualizar(pergunta.id, value);
              atualizar(detalheId, "");
            }}
            alternativas={alternativasSemInformacao}
          />
        ) : null}
        {!pergunta.opcional ? (
          <p className="text-xs text-muted-foreground">
            Se não houver informação, escreva “Não sei informar” ou “Não se aplica”.
          </p>
        ) : null}
        {erro ? (
          <p role="alert" className="text-sm text-destructive">
            {erro}
          </p>
        ) : null}
      </div>
    );
  }

  if (pergunta.tipo === "simNaoDetalhe") {
    return (
      <fieldset className="space-y-2">
        <legend className={classesRotulo}>{pergunta.enunciado}</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {[
            { value: true, label: "Sim" },
            { value: false, label: "Não" },
          ].map((item) => (
            <label
              key={item.label}
              className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-md border border-border/70 bg-surface/50 px-3 py-2.5 text-sm"
            >
              <input
                type="radio"
                name={pergunta.id}
                checked={valor === item.value}
                onChange={() => atualizar(pergunta.id, item.value)}
                className="h-4 w-4 accent-primary"
                aria-invalid={Boolean(erro)}
              />
              {item.label}
            </label>
          ))}
        </div>
        <SemInformacao
          id={pergunta.id}
          value={texto(valor)}
          onChange={(value) => {
            atualizar(pergunta.id, value);
            atualizar(detalheId, "");
          }}
          alternativas={alternativasSemInformacao}
        />
        {valor === true ? (
          <div className="space-y-1.5">
            <label htmlFor={`campo-${detalheId}`} className="text-sm">
              {pergunta.complementoSim}
            </label>
            <input
              id={`campo-${detalheId}`}
              className={classesCampo}
              value={valorDetalhe}
              onChange={(event) => atualizar(detalheId, event.target.value)}
              aria-invalid={Boolean(erro)}
            />
          </div>
        ) : null}
        {erro ? (
          <p role="alert" className="text-sm text-destructive">
            {erro}
          </p>
        ) : null}
      </fieldset>
    );
  }

  if (pergunta.tipo === "simNaoEscolha") {
    const selecionado = texto(respostas[`${pergunta.id}_opcao`]);
    const opcao = pergunta.opcoes?.find((item) => item.valor === selecionado);
    return (
      <fieldset className="space-y-2">
        <legend className={classesRotulo}>{pergunta.enunciado}</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {[
            { value: true, label: "Sim" },
            { value: false, label: "Não" },
          ].map((item) => (
            <label
              key={item.label}
              className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-md border border-border/70 bg-surface/50 px-3 py-2.5 text-sm"
            >
              <input
                type="radio"
                name={pergunta.id}
                checked={valor === item.value}
                onChange={() => {
                  atualizar(pergunta.id, item.value);
                  if (!item.value) {
                    atualizar(`${pergunta.id}_opcao`, "");
                    atualizar(detalheId, "");
                  }
                }}
                className="h-4 w-4 accent-primary"
                aria-invalid={Boolean(erro)}
              />
              {item.label}
            </label>
          ))}
        </div>
        <SemInformacao
          id={pergunta.id}
          value={texto(valor)}
          onChange={(value) => {
            atualizar(pergunta.id, value);
            atualizar(`${pergunta.id}_opcao`, "");
            atualizar(detalheId, "");
          }}
          alternativas={alternativasSemInformacao}
        />
        {valor === true ? (
          <div className="space-y-2">
            <p className="text-sm font-medium">{pergunta.complementoSim}</p>
            <div className="grid gap-2 sm:grid-cols-2">
              {(pergunta.opcoes ?? []).map((item) => (
                <label
                  key={item.valor}
                  className="flex min-h-11 cursor-pointer items-start gap-2.5 rounded-md border border-border/70 bg-surface/50 px-3 py-2.5 text-sm"
                >
                  <input
                    type="radio"
                    name={`${pergunta.id}_opcao`}
                    value={item.valor}
                    checked={selecionado === item.valor}
                    onChange={() => atualizar(`${pergunta.id}_opcao`, item.valor)}
                    className="mt-0.5 h-4 w-4 shrink-0 accent-primary"
                    aria-invalid={Boolean(erro)}
                  />
                  <span className="min-w-0 break-words">{item.rotulo}</span>
                </label>
              ))}
            </div>
            {opcao?.complemento ? (
              <input
                className={classesCampo}
                aria-label={`Especifique: ${opcao.rotulo}`}
                placeholder="Especifique"
                value={valorDetalhe}
                onChange={(event) => atualizar(detalheId, event.target.value)}
              />
            ) : null}
          </div>
        ) : null}
        {erro ? (
          <p role="alert" className="text-sm text-destructive">
            {erro}
          </p>
        ) : null}
      </fieldset>
    );
  }

  const options = pergunta.opcoes ?? [];
  const multiplas = pergunta.selecao === "multipla";
  const selecionados = Array.isArray(valor)
    ? valor.filter((item): item is string => typeof item === "string")
    : [];

  function alterarSelecao(option: OpcaoPergunta, checked: boolean) {
    if (multiplas) {
      const seguintes = checked
        ? [...new Set([...selecionados, option.valor])]
        : selecionados.filter((item) => item !== option.valor);
      atualizar(pergunta.id, seguintes);
      if (!checked) atualizar(`${pergunta.id}_detalhe_${option.valor}`, "");
    } else {
      atualizar(pergunta.id, option.valor);
      for (const anterior of options) {
        if (anterior.valor !== option.valor)
          atualizar(`${pergunta.id}_detalhe_${anterior.valor}`, "");
      }
    }
  }

  function escolhido(option: OpcaoPergunta) {
    return multiplas ? selecionados.includes(option.valor) : valor === option.valor;
  }

  return (
    <fieldset className="min-w-0 space-y-2">
      <legend className={classesRotulo}>{pergunta.enunciado}</legend>
      <div className="grid gap-2 sm:grid-cols-2">
        {options.map((option) => (
          <label
            key={option.valor}
            className="flex min-h-11 min-w-0 cursor-pointer items-start gap-2.5 rounded-md border border-border/70 bg-surface/50 px-3 py-2.5 text-sm hover:bg-surface"
          >
            {multiplas ? (
              <Checkbox
                checked={escolhido(option)}
                onCheckedChange={(checked) => alterarSelecao(option, checked === true)}
                className="mt-0.5"
              />
            ) : (
              <input
                type="radio"
                name={pergunta.id}
                value={option.valor}
                checked={escolhido(option)}
                onChange={() => alterarSelecao(option, true)}
                className="mt-0.5 h-4 w-4 shrink-0 accent-primary"
                aria-invalid={Boolean(erro)}
              />
            )}
            <span className="min-w-0 break-words">{option.rotulo}</span>
          </label>
        ))}
      </div>
      {options
        .filter((option) => option.complemento && escolhido(option))
        .map((option) => {
          const key = `${pergunta.id}_detalhe_${option.valor}`;
          return (
            <input
              key={key}
              className={classesCampo}
              aria-label={`Especifique: ${option.rotulo}`}
              placeholder="Especifique"
              value={texto(respostas[key])}
              onChange={(event) => atualizar(key, event.target.value)}
            />
          );
        })}
      {erro ? (
        <p role="alert" className="text-sm text-destructive">
          {erro}
        </p>
      ) : null}
    </fieldset>
  );
}

function SemInformacao({
  id,
  value,
  onChange,
  alternativas,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  alternativas: readonly string[];
}) {
  if (!alternativas.length) return null;
  return (
    <fieldset className="mt-2">
      <legend className="mb-1 text-xs text-muted-foreground">
        Caso não haja informação disponível:
      </legend>
      <div className="flex flex-wrap gap-2">
        {alternativas.map((alternativa) => (
          <label
            key={alternativa}
            className="flex min-h-10 cursor-pointer items-center gap-2 rounded-md border border-border/60 px-3 py-2 text-sm"
          >
            <input
              type="radio"
              name={`${id}_sem_informacao`}
              checked={value === alternativa}
              onChange={() => onChange(alternativa)}
              className="h-4 w-4 accent-primary"
            />
            {alternativa}
          </label>
        ))}
        {value &&
        alternativasSemInformacao.includes(value as (typeof alternativasSemInformacao)[number]) ? (
          <button
            type="button"
            className="min-h-10 px-2 text-xs text-muted-foreground underline"
            onClick={() => onChange("")}
          >
            Limpar resposta
          </button>
        ) : null}
      </div>
    </fieldset>
  );
}

export function MapeamentoAmbiente({ iniciarCadastro = false }: { iniciarCadastro?: boolean }) {
  const { perfil, abrangenciaGlobalTeste } = useMeuNucleo();
  const carregarDiretorioConectores = useServerFn(listarResponsaveisEntrevistaOuvir);
  const [mapeamentos, setMapeamentos] = useState<MapeamentoResumo[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erroLista, setErroLista] = useState<string | null>(null);
  const [formAberto, setFormAberto] = useState(iniciarCadastro);
  const [id, setId] = useState<string | null>(null);
  const [nome, setNome] = useState("");
  const [municipio, setMunicipio] = useState("");
  const [tipo, setTipo] = useState<TipoAmbiente | "">("");
  const [tipoPendente, setTipoPendente] = useState<TipoAmbiente | null>(null);
  const [identificacao, setIdentificacao] = useState<Identificacao>(identificacaoVazia);
  const [especificas, setEspecificas] = useState<Respostas>({});
  const [observacoes, setObservacoes] = useState("");
  const [etapa, setEtapa] = useState<Etapa>(1);
  const [erros, setErros] = useState<Record<string, string>>({});
  const [aviso, setAviso] = useState<string | null>(null);
  const [revisao, setRevisao] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [participantes, setParticipantes] = useState<SelecaoParticipantes>(selecaoInicial);
  const [erroParticipacao, setErroParticipacao] = useState<string>();
  const [consulta, setConsulta] = useState<MapeamentoConsulta | null>(null);
  const [nucleosDisponiveis, setNucleosDisponiveis] = useState<{ id: string; nome: string }[]>([]);
  const [nucleoSelecionado, setNucleoSelecionado] = useState(perfil.nucleoId ?? "");
  const processando = useRef(false);
  const chaveCadastro = useRef<string | null>(null);
  const operacao = useRef<{ assinatura: string; chave: string } | null>(null);
  const evidencias = useEvidenciasFotograficas();

  useEffect(() => {
    if (!abrangenciaGlobalTeste) return;
    void consultarAcessoMapeamento().then((acesso) => {
      if (acesso.global) {
        setNucleosDisponiveis(acesso.nucleos);
        setNucleoSelecionado((atual) => atual || acesso.nucleos[0]?.id || "");
      }
    }).catch(() => setAviso("Não foi possível validar o escopo de teste. Atualize a página e tente novamente."));
  }, [abrangenciaGlobalTeste]);

  const perguntas = tipo ? perguntasPorTipo[tipo] : [];
  const nomeTipo = useMemo(
    () => tiposAmbiente.find((item) => item.value === tipo)?.label ?? "",
    [tipo],
  );

  const atualizarLista = useCallback(async () => {
    setCarregando(true);
    setErroLista(null);
    setMapeamentos([]);
    try {
      const dados = await listarMeusMapeamentos();
      setMapeamentos(dados.mapeamentos.filter((item) => item.conector_id === perfil.userId));
    } catch (error) {
      setErroLista(
        error instanceof Error ? error.message : "Não foi possível carregar os cadastros.",
      );
    } finally {
      setCarregando(false);
    }
  }, [perfil.userId]);

  useEffect(() => {
    if (!formAberto && perfil.perfil === "CONECTOR") void atualizarLista();
  }, [atualizarLista, formAberto, perfil.perfil]);

  async function editarMapeamento(item: MapeamentoResumo) {
    if (processando.current) return;
    processando.current = true;
    setOcupado(true);
    try {
      const dados = await obterMeuMapeamento({ data: { id: item.id } });
      if (dados.mapeamento.conector_id !== perfil.userId) throw new Error("Somente o responsável pode editar este cadastro.");
      setParticipantes({ forma: dados.mapeamento.forma_realizacao ?? "", participanteId: dados.mapeamento.conector_participante_id ?? "" });
      setErroParticipacao(undefined);
      await evidencias.restaurar(dados.mapeamento.evidencias_ids ?? []);
      chaveCadastro.current = null;
      operacao.current = null;
      const respostas = objetoJson(dados.respostas);
      const dadosIdentificacao = objetoJson(respostas["identificacao"]);
      setId(item.id);
      setFormAberto(true);
      setNome(item.nome ?? "");
      setMunicipio(item.municipio ?? "");
      setTipo(item.tipo ?? "");
      setIdentificacao({
        ...identificacaoVazia,
        ...Object.fromEntries(
          Object.entries(dadosIdentificacao).map(([chave, valor]) => [
            chave,
            typeof valor === "string" ? valor : "",
          ]),
        ),
      });
      setEspecificas(objetoJson(respostas["especificas"]));
      setObservacoes(texto(respostas["observacoes"]));
      setEtapa(1);
      setErros({});
      setAviso(null);
      setRevisao(dados.revisoes[0]?.comentario || null);
    } catch (error) {
      setAviso(error instanceof Error ? error.message : "Não foi possível abrir o rascunho.");
    } finally {
      processando.current = false;
      setOcupado(false);
    }
  }

  async function consultarMapeamento(item: MapeamentoResumo) {
    if (processando.current) return;
    if (consulta?.mapeamento.id === item.id) {
      setConsulta(null);
      return;
    }
    processando.current = true;
    setOcupado(true);
    setAviso(null);
    try {
      setConsulta(await obterMeuMapeamento({ data: { id: item.id } }));
    } catch (error) {
      setAviso(error instanceof Error ? error.message : "Não foi possível consultar o mapeamento.");
    } finally {
      processando.current = false;
      setOcupado(false);
    }
  }

  function setCampoIdentificacao(campo: keyof Identificacao, valor: string) {
    setIdentificacao((atual) => ({ ...atual, [campo]: valor }));
  }

  function setResposta(campo: string, valor: Json) {
    setEspecificas((atual) => ({ ...atual, [campo]: valor }));
  }

  function trocarTipo(novoTipo: TipoAmbiente) {
    setTipo(novoTipo);
    setTipoPendente(null);
    setEspecificas({});
    setErros({});
    setCampoIdentificacao("tipoOutro", "");
  }

  function solicitarTrocaTipo(novoTipo: TipoAmbiente) {
    if (novoTipo === tipo) return;
    if (perguntas.some(({ id }) => {
      const resposta = especificas[id];
      return Array.isArray(resposta) ? resposta.length > 0 : resposta != null && resposta !== "";
    })) setTipoPendente(novoTipo);
    else trocarTipo(novoTipo);
  }

  function errosIdentificacao() {
    const novosErros: Record<string, string> = {};
    if (!nome.trim()) novosErros["nome"] = "Preencha este campo.";
    if (!municipio) novosErros["municipio"] = "Selecione o município.";
    if (!tipo) novosErros["tipo"] = "Selecione o tipo de ambiente.";
    if (tipo === "outro" && !identificacao.tipoOutro.trim())
      novosErros["tipoOutro"] = "Especifique o tipo de ambiente.";
    for (const campo of ["endereco", "anoInicio", "objetivo", "mantenedor"] as const) {
      if (!identificacao[campo]?.trim()) novosErros[campo] = "Preencha este campo.";
    }
    if (
      identificacao.anoInicio &&
      !alternativasSemInformacao.includes(
        identificacao.anoInicio as (typeof alternativasSemInformacao)[number],
      ) &&
      !/^\d+$/.test(identificacao.anoInicio)
    ) {
      novosErros["anoInicio"] =
        "Informe um ano numérico ou selecione “Não sei informar” ou “Não se aplica”.";
    }
    for (const [campo, valor] of [
      ["publicoAlvo", identificacao.publicoAlvo],
      ["fontesFinanciamento", identificacao.fontesFinanciamento],
      ["produtosServicos", identificacao.produtosServicos],
    ] as const) {
      if (!valor) novosErros[campo] = "Selecione uma opção.";
    }
    if (
      identificacao.publicoAlvo === valoresPublico.at(-1) &&
      !identificacao.publicoAlvoOutro.trim()
    )
      novosErros["publicoAlvoOutro"] = "Especifique a resposta.";
    if (
      identificacao.fontesFinanciamento === valoresFinanciamento.at(-1) &&
      !identificacao.fonteFinanciamentoOutra.trim()
    )
      novosErros["fonteFinanciamentoOutra"] = "Especifique a resposta.";
    if (
      identificacao.produtosServicos === valoresProdutos.at(-1) &&
      !identificacao.produtosServicosOutros.trim()
    )
      novosErros["produtosServicosOutros"] = "Especifique a resposta.";
    return novosErros;
  }

  function validarIdentificacao() {
    const novosErros = errosIdentificacao();
    setErros(novosErros);
    return Object.keys(novosErros).length === 0;
  }

  function errosEtapaEspecifica() {
    if (!tipo) return { tipo: "Selecione o tipo de ambiente." };
    return validarPerguntas(tipo, especificas);
  }

  function validarEtapaEspecifica() {
    const novosErros = errosEtapaEspecifica();
    setErros(novosErros);
    return Object.keys(novosErros).length === 0;
  }

  function avancar() {
    if (etapa === 1) {
      const problema = erroParticipantes(participantes);
      setErroParticipacao(problema);
      if (!validarIdentificacao() || problema) return;
    }
    if (etapa === 2 && !validarEtapaEspecifica()) return;
    setErros({});
    setEtapa((atual) => Math.min(3, atual + 1) as Etapa);
  }

  function respostasCompletas(): RespostasCompletas {
    return {
      identificacao,
      especificas,
      observacoes,
    };
  }

  async function salvar(enviar: boolean) {
    if (processando.current) return;
    setAviso(null);
    const problemaParticipacao = erroParticipantes(participantes);
    setErroParticipacao(problemaParticipacao);
    if (problemaParticipacao || !participantes.forma) {
      setEtapa(1);
      return;
    }
    if (!enviar) {
      const { erros: errosRascunho } = conferirRespostasEspecificas(tipo || null, especificas, false);
      if (Object.keys(errosRascunho).length) {
        setErros(errosRascunho);
        setEtapa(2);
        return;
      }
    }
    if (enviar) {
      const errosGeral = errosIdentificacao();
      const errosEspecificos = errosEtapaEspecifica();
      const observacoesValida = Boolean(observacoes.trim());
      const novosErros = { ...errosGeral, ...errosEspecificos };
      if (!observacoesValida)
        novosErros["observacoes"] =
          "Preencha este campo. Se não houver informação, escreva “Não se aplica”.";
      setErros(novosErros);
      if (Object.keys(novosErros).length > 0) {
        if (Object.keys(errosGeral).length) setEtapa(1);
        else if (Object.keys(errosEspecificos).length) setEtapa(2);
        else setEtapa(3);
        return;
      }
    }

    if (!evidencias.validar(enviar, true)) {
      setEtapa(3);
      return;
    }
    if (evidencias.fotos.some((foto) => !foto.evidencia)) setEtapa(3);
    processando.current = true;
    setOcupado(true);
    try {
      chaveCadastro.current ??= criarUuid();
      const dados = {
        id,
        nome: nome.trim() || null,
        municipio: municipio || null,
        tipo: tipo || null,
        respostas: respostasCompletas(),
        evidenciasIds: await evidencias.enviar(),
        formaRealizacao: participantes.forma,
        conectorParticipanteId: participantes.forma === "dupla" ? participantes.participanteId : null,
        enviar,
        chaveCadastro: chaveCadastro.current,
        nucleoId: abrangenciaGlobalTeste ? nucleoSelecionado : perfil.nucleoId,
      };
      const assinatura = JSON.stringify(dados);
      if (operacao.current?.assinatura !== assinatura) {
        operacao.current = { assinatura, chave: criarUuid() };
      }
      const retorno = await salvarMapeamentoAmbiente({
        data: { ...dados, chaveOperacao: operacao.current.chave },
      });
      setId(retorno.id);
      setAviso(enviar ? "Cadastro enviado para aprovação da Coordenação." : "Rascunho salvo.");
      if (enviar) {
        chaveCadastro.current = null;
        operacao.current = null;
        evidencias.alterar([]);
        setFormAberto(false);
        setId(null);
        setNome("");
        setMunicipio("");
        setTipo("");
        setIdentificacao({ ...identificacaoVazia });
        setEspecificas({});
        setObservacoes("");
        setEtapa(1);
      }
    } catch (error) {
      const mensagem = error instanceof Error ? error.message : "";
      if (mensagem.startsWith("Unauthorized:")) {
        setAviso("Sua sessão expirou ou é inválida. Entre novamente antes de tentar enviar.");
      } else if (/failed to fetch|networkerror|missing supabase/i.test(mensagem)) {
        setAviso("Não foi possível concluir o envio. Seus dados foram mantidos. Tente novamente.");
      } else {
        setAviso(mensagem || "Não foi possível salvar o cadastro.");
      }
    } finally {
      processando.current = false;
      setOcupado(false);
    }
  }

  if (perfil.perfil !== "CONECTOR") {
    return (
      <section className="panel rounded-lg p-5 text-sm text-muted-foreground">
        O cadastro de ambientes está disponível para Conectores. A Coordenação pode revisar os
        envios na área de revisão.
      </section>
    );
  }

  if (!perfil.nucleoId && !abrangenciaGlobalTeste) {
    return <section className="panel rounded-lg p-5 text-sm text-muted-foreground">Este perfil não possui Núcleo Territorial vinculado.</section>;
  }

  if (formAberto) {
    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">
              Reconhecer · Dados Secundários
            </p>
            <h2 className="mt-1 font-brand-condensed text-2xl font-semibold">
              Mapeamento de ambientes
            </h2>
          </div>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setFormAberto(false);
              setAviso(null);
            }}
            disabled={ocupado}
          >
            <ArrowLeft className="mr-2 h-4 w-4" /> Meus envios
          </Button>
        </div>

        <section className="rounded-lg border border-primary/20 bg-primary/5 p-4">
          <h3 className="text-sm font-semibold">Instruções de preenchimento</h3>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-relaxed text-muted-foreground">
            {instrucoesPreenchimento.map((instrucao) => (
              <li key={instrucao}>{instrucao}</li>
            ))}
          </ul>
        </section>

        {abrangenciaGlobalTeste ? (
          <div className="space-y-1.5">
            <label htmlFor="nucleo-mapeamento" className={classesRotulo}>Núcleo Territorial do cadastro</label>
            <select id="nucleo-mapeamento" className={classesCampo} value={nucleoSelecionado} onChange={(event) => setNucleoSelecionado(event.target.value)} required>
              <option value="">Selecione o Núcleo</option>
              {nucleosDisponiveis.map((nucleo) => <option key={nucleo.id} value={nucleo.id}>{nucleo.nome}</option>)}
            </select>
          </div>
        ) : null}

        {revisao ? (
          <p
            role="status"
            className="rounded-md border border-amber-400/40 bg-amber-50 p-3 text-sm text-amber-900"
          >
            Ajustes solicitados: {revisao}
          </p>
        ) : null}
        {aviso ? (
          <p role="status" className="rounded-md border border-primary/30 bg-primary/5 p-3 text-sm">
            {aviso}
          </p>
        ) : null}

        <nav aria-label="Etapas do formulário" className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          {etapas.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setEtapa(item.id)}
              disabled={item.id === 2 && !tipo}
              aria-current={etapa === item.id ? "step" : undefined}
              className={`flex min-h-11 items-center gap-2 rounded-md border px-3 py-2 text-left text-sm ${
                etapa === item.id
                  ? "border-primary bg-primary/10 font-semibold text-foreground"
                  : "border-border/70 bg-surface/50 text-muted-foreground"
              }`}
            >
              <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full border border-current text-xs">
                {item.id}
              </span>
              {item.nome}
            </button>
          ))}
        </nav>

        <section className="panel min-w-0 space-y-5 rounded-lg p-4 sm:p-6">
          {etapa === 1 ? (
            <>
              <h3 className="font-semibold">Identificação geral</h3>
              <ParticipantesAtividade valor={participantes} responsavelId={perfil.userId} carregarDiretorio={carregarDiretorioConectores} aoAlterar={(valor) => {
                setParticipantes(valor);
                setErroParticipacao(undefined);
              }} ocupado={ocupado} erro={erroParticipacao} />
              <div className="grid min-w-0 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5 sm:col-span-2">
                  <label htmlFor="nome-ambiente" className={classesRotulo}>
                    Nome do ambiente de inovação
                  </label>
                  <input
                    id="nome-ambiente"
                    className={classesCampo}
                    value={nome}
                    onChange={(event) => setNome(event.target.value)}
                    aria-invalid={Boolean(erros["nome"])}
                  />
                  {erros["nome"] ? (
                    <p role="alert" className="text-sm text-destructive">
                      {erros["nome"]}
                    </p>
                  ) : null}
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="sigla-ambiente" className={classesRotulo}>
                    Sigla (se houver){" "}
                    <span className="font-normal text-muted-foreground">(opcional)</span>
                  </label>
                  <input
                    id="sigla-ambiente"
                    className={classesCampo}
                    value={identificacao.sigla}
                    onChange={(event) => setCampoIdentificacao("sigla", event.target.value)}
                  />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <fieldset>
                    <legend className={classesRotulo}>
                      Tipo de ambiente de inovação (obrigatório)
                    </legend>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {tiposAmbiente.map((item) => (
                        <label
                          key={item.value}
                          className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-md border border-border/70 bg-surface/50 px-3 py-2.5 text-sm"
                        >
                          <input
                            type="radio"
                            name="tipo-ambiente"
                            value={item.value}
                            checked={tipo === item.value}
                            required
                            onChange={() => solicitarTrocaTipo(item.value)}
                            className="h-4 w-4 accent-primary"
                            aria-invalid={Boolean(erros["tipo"])}
                          />
                          {item.label}
                        </label>
                      ))}
                    </div>
                    {tipo === "outro" ? (
                      <input
                        className={`${classesCampo} mt-2`}
                        aria-label="Especifique o tipo de ambiente"
                        placeholder="Especifique"
                        required
                        value={identificacao.tipoOutro}
                        onChange={(event) => setCampoIdentificacao("tipoOutro", event.target.value)}
                        aria-invalid={Boolean(erros["tipoOutro"])}
                      />
                    ) : null}
                    {erros["tipo"] ? (
                      <p role="alert" className="mt-1 text-sm text-destructive">
                        {erros["tipo"]}
                      </p>
                    ) : null}
                    {erros["tipoOutro"] ? (
                      <p role="alert" className="mt-1 text-sm text-destructive">
                        {erros["tipoOutro"]}
                      </p>
                    ) : null}
                  </fieldset>
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="municipio-ambiente" className={classesRotulo}>
                    Município onde está localizado
                  </label>
                  <select
                    id="municipio-ambiente"
                    className={classesCampo}
                    value={municipio}
                    onChange={(event) => setMunicipio(event.target.value)}
                    aria-invalid={Boolean(erros["municipio"])}
                  >
                    <option value="">Selecione o município</option>
                    {municipiosES.map((item) => (
                      <option key={item.codigo} value={item.nome}>
                        {item.nome}
                      </option>
                    ))}
                  </select>
                  {erros["municipio"] ? (
                    <p role="alert" className="text-sm text-destructive">
                      {erros["municipio"]}
                    </p>
                  ) : null}
                </div>
                <TextField
                  id="endereco"
                  label="Endereço completo"
                  value={identificacao.endereco}
                  onChange={(value) => setCampoIdentificacao("endereco", value)}
                  error={erros["endereco"]}
                />
                <TextField
                  id="anoInicio"
                  label="Ano de início das atividades"
                  type="number"
                  value={identificacao.anoInicio}
                  onChange={(value) => setCampoIdentificacao("anoInicio", value)}
                  error={erros["anoInicio"]}
                />
                <TextField
                  id="objetivo"
                  label="Qual o principal objetivo declarado deste ambiente de inovação?"
                  multiline
                  value={identificacao.objetivo}
                  onChange={(value) => setCampoIdentificacao("objetivo", value)}
                  error={erros["objetivo"]}
                />
                <div className="sm:col-span-2">
                  <ChoiceField
                    id="publicoAlvo"
                    label="Qual o público-alvo prioritário?"
                    options={opcoesComComplemento(valoresPublico, valoresPublico.length - 1)}
                    value={identificacao.publicoAlvo}
                    onChange={(value) => setCampoIdentificacao("publicoAlvo", value)}
                    detailValue={identificacao.publicoAlvoOutro}
                    onDetailChange={(value) => setCampoIdentificacao("publicoAlvoOutro", value)}
                    error={erros["publicoAlvo"] ?? erros["publicoAlvoOutro"]}
                  />
                </div>
                <TextField
                  id="mantenedor"
                  label="Quem é o mantenedor ou a instituição responsável pela gestão do ambiente? (Ex.: Governo do Estado, Prefeitura, Universidade, Empresa privada, Associação, Fundação, etc.)"
                  multiline
                  value={identificacao.mantenedor}
                  onChange={(value) => setCampoIdentificacao("mantenedor", value)}
                  error={erros["mantenedor"]}
                />
                <div className="sm:col-span-2">
                  <ChoiceField
                    id="fontesFinanciamento"
                    label="Quais são as principais fontes de financiamento para a manutenção e operação do ambiente?"
                    options={opcoesComComplemento(
                      valoresFinanciamento,
                      valoresFinanciamento.length - 1,
                    )}
                    value={identificacao.fontesFinanciamento}
                    onChange={(value) => setCampoIdentificacao("fontesFinanciamento", value)}
                    detailValue={identificacao.fonteFinanciamentoOutra}
                    onDetailChange={(value) =>
                      setCampoIdentificacao("fonteFinanciamentoOutra", value)
                    }
                    error={erros["fontesFinanciamento"] ?? erros["fonteFinanciamentoOutra"]}
                  />
                </div>
                <div className="sm:col-span-2">
                  <ChoiceField
                    id="produtosServicos"
                    label="Quais produtos ou serviços são oferecidos pelo ambiente aos seus usuários?"
                    options={opcoesComComplemento(valoresProdutos, valoresProdutos.length - 1)}
                    value={identificacao.produtosServicos}
                    onChange={(value) => setCampoIdentificacao("produtosServicos", value)}
                    detailValue={identificacao.produtosServicosOutros}
                    onDetailChange={(value) =>
                      setCampoIdentificacao("produtosServicosOutros", value)
                    }
                    error={erros["produtosServicos"] ?? erros["produtosServicosOutros"]}
                  />
                </div>
              </div>
            </>
          ) : null}

          {etapa === 2 && tipo ? (
            <div className="space-y-5">
              <div>
                <h3 className="font-semibold">Questionário específico</h3>
                <p className="mt-1 text-sm text-muted-foreground">{nomeTipo}</p>
                {tipo === "outro" ? (
                  <p className="mt-2 text-sm text-muted-foreground">
                    OUTROS AMBIENTES DE INOVAÇÃO (preencher caso o ambiente não se enquadre nas
                    categorias anteriores — ex.:Laboratório de Inovação, Centro de Inovação, Living
                    Lab, Distrito de Inovação,etc.)
                  </p>
                ) : null}
              </div>
              {perguntas.map((pergunta, indice) => (
                <div key={pergunta.id} className="rounded-md border border-border/60 p-3 sm:p-4">
                  <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Pergunta {indice + 1}
                  </p>
                  <PerguntaField
                    pergunta={pergunta}
                    respostas={especificas}
                    atualizar={setResposta}
                    erro={
                      erros[pergunta.id] ??
                      Object.entries(erros).find(([key]) => key.startsWith(`${pergunta.id}_`))?.[1]
                    }
                  />
                </div>
              ))}
            </div>
          ) : null}

          {etapa === 3 ? (
            <div className="space-y-2">
              <h3 className="font-semibold">Observações Finais (Caderno de Campo)</h3>
              <label
                htmlFor="observacoes-ambiente"
                className="block text-sm leading-relaxed text-muted-foreground"
              >
                {orientacaoObservacoes}
              </label>
              <textarea
                id="observacoes-ambiente"
                className={`${classesCampo} min-h-40 resize-y`}
                value={observacoes}
                onChange={(event) => setObservacoes(event.target.value)}
                aria-invalid={Boolean(erros["observacoes"])}
              />
              {erros["observacoes"] ? (
                <p role="alert" className="text-sm text-destructive">
                  {erros["observacoes"]}
                </p>
              ) : null}
              <EvidenciasFotograficas fotos={evidencias.fotos} aoAlterar={evidencias.alterar} exigirFonte ocupado={ocupado} progresso={evidencias.progresso} erro={evidencias.erro} />
            </div>
          ) : null}

          <div className="flex flex-col-reverse gap-2 border-t border-border/60 pt-4 sm:flex-row sm:items-center sm:justify-between">
            <Button
              type="button"
              variant="outline"
              onClick={() => void salvar(false)}
              disabled={ocupado}
              className="min-h-11"
            >
              <Save className="mr-2 h-4 w-4" /> Salvar rascunho
            </Button>
            <div className="flex gap-2">
              {etapa > 1 ? (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setEtapa((atual) => (atual - 1) as Etapa)}
                  disabled={ocupado}
                  className="min-h-11"
                >
                  <ArrowLeft className="mr-2 h-4 w-4" /> Voltar
                </Button>
              ) : null}
              {etapa < 3 ? (
                <Button type="button" onClick={avancar} className="min-h-11">
                  Continuar <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              ) : (
                <Button
                  type="button"
                  onClick={() => void salvar(true)}
                  disabled={ocupado}
                  className="min-h-11"
                >
                  <Check className="mr-2 h-4 w-4" /> Enviar para aprovação
                </Button>
              )}
            </div>
          </div>
        </section>
        <AlertDialog open={tipoPendente !== null} onOpenChange={(aberto) => {
          if (!aberto) setTipoPendente(null);
        }}>
          <AlertDialogContent className="max-w-[calc(100%-2rem)] rounded-lg sm:max-w-md">
            <AlertDialogTitle>Alterar tipo de ambiente?</AlertDialogTitle>
            <AlertDialogDescription>
              As respostas do questionário atual serão descartadas. Os demais dados da identificação geral serão preservados.
            </AlertDialogDescription>
            <div className="flex flex-wrap justify-end gap-2">
              <AlertDialogCancel>Manter tipo atual</AlertDialogCancel>
              <AlertDialogAction onClick={() => tipoPendente && trocarTipo(tipoPendente)}>
                Alterar tipo e descartar respostas
              </AlertDialogAction>
            </div>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {erroLista ? (
        <div
          role="alert"
          className="flex flex-col items-start gap-2 rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive sm:flex-row sm:items-center sm:justify-between"
        >
          <p>{erroLista}</p>
          <Button type="button" size="sm" variant="outline" onClick={() => void atualizarLista()} disabled={carregando}>
            Tentar novamente
          </Button>
        </div>
      ) : null}
      {aviso ? (
        <p role="status" className="rounded-md border border-primary/30 bg-primary/5 p-3 text-sm">
          {aviso}
        </p>
      ) : null}

      {carregando ? (
        <p className="py-8 text-center text-sm text-muted-foreground">Carregando cadastros…</p>
      ) : null}
      {!carregando && !erroLista && !mapeamentos.length ? (
        <section className="panel rounded-lg p-6 text-center">
          <p className="text-sm text-muted-foreground">Você ainda não cadastrou ambientes.</p>
        </section>
      ) : null}

      <ul className="grid gap-3">
        {mapeamentos.map((item) => (
          <li
            key={item.id}
            className="panel grid min-w-0 gap-3 rounded-lg p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center"
          >
            <div className="min-w-0">
              <h3 className="break-words font-semibold">{item.nome || "Rascunho sem nome"}</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                {item.municipio || "Município pendente"}
                {item.tipo ? ` · ${tiposAmbiente.find((t) => t.value === item.tipo)?.label}` : ""}
              </p>
              {item.globalProjection ? (
                <p className="mt-1 text-xs text-muted-foreground">Núcleo: {item.nucleo_nome}</p>
              ) : null}
              {!item.globalProjection || item.proprio ? (
                <p className="mt-1 text-xs text-muted-foreground">
                  {item.status ? statusMapeamento(item.status) : "Situação indisponível"}
                  {item.possivel_duplicado
                    ? " · possível cadastro duplicado — em análise da Coordenação"
                    : ""}
                </p>
              ) : null}
            </div>
            {item.proprio && item.conector_id === perfil.userId && (item.status === "rascunho" || item.status === "ajustes_solicitados") ? (
              <Button
                type="button"
                variant="outline"
                onClick={() => void editarMapeamento(item)}
                disabled={ocupado}
                className="min-h-11 shrink-0"
              >
                {item.status === "rascunho" ? "Continuar rascunho" : "Revisar ajustes"}
              </Button>
            ) : item.globalProjection && !item.proprio ? null : item.conector_id !== perfil.userId ? (
              <span className="shrink-0 text-sm text-muted-foreground">Atividade compartilhada</span>
            ) : item.status === "aprovado" ? (
              <span className="shrink-0 text-sm font-semibold text-emerald-700">Aprovado · +50 XP</span>
            ) : (
              <span className="shrink-0 text-sm text-muted-foreground">Aguardando Coordenação</span>
            )}
            {(!item.globalProjection || item.proprio) ? (
              <ConsultarEvidenciasFotograficas ids={item.evidencias_ids ?? []} />
            ) : null}
            {(!item.globalProjection || item.proprio) && item.status !== "rascunho" ? (
              <div className="col-span-full min-w-0 space-y-3">
                <Button type="button" variant="outline" size="sm" disabled={ocupado} onClick={() => void consultarMapeamento(item)} aria-expanded={consulta?.mapeamento.id === item.id}>
                  {consulta?.mapeamento.id === item.id ? "Fechar detalhes" : "Ver detalhes"}
                </Button>
                {consulta?.mapeamento.id === item.id ? (
                  <div className="space-y-4">
                    <DetalhesParticipantesAtividade forma={consulta.mapeamento.forma_realizacao} identificacao={consulta.mapeamento.participantes_identificacao} />
                    <ConteudoRespostas resposta={consulta.respostas} tipo={consulta.mapeamento.tipo} />
                  </div>
                ) : null}
              </div>
            ) : null}
          </li>
        ))}
      </ul>
    </div>
  );
}

function TextField({
  id,
  label,
  value,
  onChange,
  error,
  multiline = false,
  type = "text",
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string | undefined;
  multiline?: boolean;
  type?: "text" | "number";
}) {
  return (
    <div className="min-w-0 space-y-1.5">
      <label htmlFor={`campo-${id}`} className={classesRotulo}>
        {label}
      </label>
      {multiline ? (
        <textarea
          id={`campo-${id}`}
          className={`${classesCampo} min-h-24 resize-y`}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          aria-invalid={Boolean(error)}
        />
      ) : (
        <input
          id={`campo-${id}`}
          type="text"
          inputMode={type === "number" ? "numeric" : undefined}
          disabled={
            type === "number" &&
            alternativasSemInformacao.includes(value as (typeof alternativasSemInformacao)[number])
          }
          className={classesCampo}
          value={
            type === "number" &&
            alternativasSemInformacao.includes(value as (typeof alternativasSemInformacao)[number])
              ? ""
              : value
          }
          onChange={(event) => onChange(event.target.value)}
          aria-invalid={Boolean(error)}
        />
      )}
      {type === "number" ? (
        <SemInformacao
          id={id}
          value={value}
          onChange={onChange}
          alternativas={alternativasSemInformacao}
        />
      ) : null}
      {!id.includes("sigla") ? (
        <p className="text-xs text-muted-foreground">
          Se não houver informação, escreva “Não sei informar” ou “Não se aplica”.
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function statusMapeamento(status: string) {
  const rotulos: Record<string, string> = {
    rascunho: "Rascunho",
    em_validacao: "Em análise",
    ajustes_solicitados: "Ajustes solicitados",
    aprovado: "Aprovado",
  };
  return rotulos[status] ?? status;
}
