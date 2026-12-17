import { useEffect, useId } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  alterarFormaRealizacaoOuvir,
  responsaveisOuvirKeys,
  rotuloConectorOuvir,
  type ConectorResponsavelOuvir,
  type IdentificacaoOuvir,
} from "@/data/participantesOuvir";
import { listarResponsaveisEntrevistaOuvir } from "@/lib/ouvir.functions";

const inputClass = "mt-1.5 min-h-11 w-full rounded-md border border-border/80 bg-surface px-3.5 py-2.5 text-sm";

export function ResponsaveisOuvir({
  identificacao,
  aoAlterar,
  userId,
  ocupado = false,
}: {
  identificacao: IdentificacaoOuvir;
  aoAlterar: (campo: string, valor: string) => void;
  userId: string;
  ocupado?: boolean;
}) {
  const id = useId();
  const carregarDiretorio = useServerFn(listarResponsaveisEntrevistaOuvir);
  const consulta = useQuery({
    queryKey: ["responsaveis-entrevista-ouvir", userId],
    queryFn: () => carregarDiretorio(),
    staleTime: 60_000,
  });
  const forma = identificacao["forma_realizacao"] ?? "";
  const lista = (consulta.data ?? []).filter(({ tipo }) => tipo !== "autorizacao");
  const atual = lista.find((conector) => conector.id === userId);
  const nomeResponsavelIndividual = identificacao["responsavel_1_nome"] || atual?.nome;
  const nucleoResponsavelIndividual = identificacao["responsavel_1_nucleo"] || atual?.nucleo;

  useEffect(() => {
    if (forma !== "dupla" || !atual) return;

    const primeiro = responsaveisOuvirKeys[0];
    const segundo = responsaveisOuvirKeys[1];
    const primeiroEhAutenticado = identificacao[primeiro.id] === userId;
    const segundoEhAutenticado = identificacao[segundo.id] === userId;
    const dadosPrimeiroAnterior = {
      id: identificacao[primeiro.id] ?? "",
      nome: identificacao[primeiro.nome] ?? "",
      nucleo: identificacao[primeiro.nucleo] ?? "",
    };

    if (segundoEhAutenticado && dadosPrimeiroAnterior.id && dadosPrimeiroAnterior.id !== userId) {
      aoAlterar(segundo.id, dadosPrimeiroAnterior.id);
      aoAlterar(segundo.nome, dadosPrimeiroAnterior.nome);
      aoAlterar(segundo.nucleo, dadosPrimeiroAnterior.nucleo);
    } else if (segundoEhAutenticado && !primeiroEhAutenticado) {
      aoAlterar(segundo.id, "");
      aoAlterar(segundo.nome, "");
      aoAlterar(segundo.nucleo, "");
    }

    if (!primeiroEhAutenticado || identificacao[primeiro.nome] !== atual.nome || identificacao[primeiro.nucleo] !== atual.nucleo) {
      aoAlterar(primeiro.id, atual.id);
      aoAlterar(primeiro.nome, atual.nome);
      aoAlterar(primeiro.nucleo, atual.nucleo);
    }
  }, [forma, atual, userId, identificacao, aoAlterar]);

  function opcoes(indice: number): ConectorResponsavelOuvir[] {
    const chave = responsaveisOuvirKeys[indice]!;
    const outraChave = responsaveisOuvirKeys[indice === 0 ? 1 : 0]!;
    const selecionado = identificacao[chave.id];
    const outroSelecionado = identificacao[outraChave.id];
    const resultado = lista.filter(({ id: conectorId }) => conectorId !== outroSelecionado && (indice !== 1 || conectorId !== userId));
    if (selecionado && !(indice === 1 && selecionado === userId) && !resultado.some(({ id: conectorId }) => conectorId === selecionado)) {
      const nome = identificacao[chave.nome];
      const nucleo = identificacao[chave.nucleo];
      if (nome && nucleo) resultado.push({ id: selecionado, nome, nucleo });
    }
    return resultado;
  }

  return (
    <fieldset disabled={ocupado} className="min-w-0 space-y-3 rounded-lg border border-border bg-surface/60 p-3 sm:p-4">
      <legend className="px-1 text-sm font-semibold text-primary">Forma de realização</legend>
      <label htmlFor={`${id}-forma`} className="block text-sm font-medium">
        Forma de realização <span className="text-destructive" aria-hidden="true">*</span>
        <select
          id={`${id}-forma`}
          className={inputClass}
          value={forma}
          onChange={(event) => {
            const atualizada = alterarFormaRealizacaoOuvir(identificacao, event.target.value as "individual" | "dupla" | "");
            aoAlterar("forma_realizacao", atualizada["forma_realizacao"] ?? "");
            if (atualizada["forma_realizacao"] !== "dupla") {
              for (const chave of responsaveisOuvirKeys) {
                aoAlterar(chave.id, "");
                aoAlterar(chave.nome, "");
                aoAlterar(chave.nucleo, "");
              }
            }
          }}
          required
        >
          <option value="">Selecione</option>
          <option value="individual">Individual</option>
          <option value="dupla">Em dupla</option>
        </select>
      </label>

      {forma === "individual" ? (
        <div className="text-sm" aria-live="polite">
          <p className="font-medium">Conector responsável</p>
          {nomeResponsavelIndividual && nucleoResponsavelIndividual
            ? <p>{rotuloConectorOuvir({ nome: nomeResponsavelIndividual, nucleo: nucleoResponsavelIndividual })}</p>
            : <p>Responsável identificado pela sessão autenticada.</p>}
        </div>
      ) : null}

      {forma === "dupla" ? (
        <div className="grid gap-3 sm:grid-cols-2">
          {responsaveisOuvirKeys.map((chave, indice) => indice === 0 ? (
            <div key={chave.id} className="space-y-1 text-sm" aria-live="polite">
              <p className="block font-medium">Integrante 1 · Conector autenticado</p>
              {atual ? <p>{rotuloConectorOuvir(atual)}</p> : identificacao[chave.id] === userId && identificacao[chave.nome] && identificacao[chave.nucleo]
                ? <p>{rotuloConectorOuvir({ nome: identificacao[chave.nome]!, nucleo: identificacao[chave.nucleo]! })}</p>
                : consulta.isPending ? <p role="status">Carregando identificação...</p>
                  : <p role="alert" className="text-destructive">Não foi possível identificar o Conector autenticado.</p>}
            </div>
          ) : (
            <label key={chave.id} htmlFor={`${id}-${chave.id}`} className="block text-sm font-medium">
              Integrante 2 · outro Conector <span className="text-destructive" aria-hidden="true">*</span>
              <select
                id={`${id}-${chave.id}`}
                className={inputClass}
                value={identificacao[chave.id] ?? ""}
                onChange={(event) => {
                  aoAlterar(chave.id, event.target.value);
                  aoAlterar(chave.nome, "");
                  aoAlterar(chave.nucleo, "");
                }}
                required
              >
                <option value="">Selecione um Conector</option>
                {opcoes(indice).map((conector) => (
                  <option key={conector.id} value={conector.id}>{rotuloConectorOuvir(conector)}</option>
                ))}
              </select>
            </label>
          ))}
          {consulta.isPending ? <p role="status" className="text-sm text-muted-foreground sm:col-span-2">Carregando Conectores autorizados…</p> : null}
          {consulta.isError ? (
            <p role="alert" className="text-sm text-destructive sm:col-span-2">
              Não foi possível carregar os Conectores autorizados. {" "}
              <button type="button" className="underline" onClick={() => void consulta.refetch()}>Tentar novamente</button>
            </p>
          ) : null}
          {!consulta.isPending && !consulta.isError && lista.length < 2 ? (
            <p role="status" className="text-sm text-muted-foreground sm:col-span-2">São necessários dois Conectores ativos e autorizados para a entrevista em dupla.</p>
          ) : null}
        </div>
      ) : null}
    </fieldset>
  );
}

