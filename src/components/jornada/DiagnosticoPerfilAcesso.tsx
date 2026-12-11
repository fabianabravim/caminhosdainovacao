import { useCallback, useEffect, useState } from "react";
import { Check, CircleAlert, CircleHelp, RefreshCw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  type DiagnosticoPerfilAcesso,
  type EstadoConsulta,
} from "@/lib/diagnosticoPerfilAcesso";
import { obterDiagnosticoPerfilAcesso } from "@/lib/diagnosticoPerfilAcesso.functions";

type EstadoVisual = "Correto" | "Divergente" | "Ausente" | "Não consultado";
type Linha = { informacao: string; valor: string; resultado: EstadoVisual };

const classesResultado: Record<EstadoVisual, string> = {
  Correto: "border-emerald-500/25 bg-emerald-500/10 text-emerald-800",
  Divergente: "border-amber-500/30 bg-amber-500/10 text-amber-800",
  Ausente: "border-border bg-secondary text-muted-foreground",
  "Não consultado": "border-border bg-surface/70 text-muted-foreground",
};

function statusDaConsulta(estado: EstadoConsulta): EstadoVisual | null {
  return estado === "erro" || estado === "nao_consultada" ? "Não consultado" : null;
}

function valorConsulta<T>(
  consulta: {
    estado: EstadoConsulta;
    encontrado: boolean;
    valor: T | null;
    codigo?: string;
    mensagem?: string;
  },
  formatar: (valor: T) => string,
): string {
  if (consulta.estado === "nao_consultada") return "Não consultado";
  if (consulta.estado === "erro") {
    const detalhe = [consulta.codigo ? `código ${consulta.codigo}` : null, consulta.mensagem]
      .filter(Boolean)
      .join(" · ");
    return detalhe
      ? `Falha na consulta: ${detalhe}`
      : "Falha na consulta; verifique as permissões/RLS.";
  }
  return consulta.encontrado && consulta.valor !== null
    ? formatar(consulta.valor)
    : "Nenhum registro visível para esta sessão";
}

function linhasDoDiagnostico(diagnostico: DiagnosticoPerfilAcesso): Linha[] {
  const papelEncontrado = diagnostico.papel.encontrado && diagnostico.papel.estado === "consultada";
  const perfilEncontrado =
    diagnostico.perfil.encontrado && diagnostico.perfil.estado === "consultada";
  const autorizacaoEncontrada =
    diagnostico.autorizacao.encontrado && diagnostico.autorizacao.estado === "consultada";
  const papel = diagnostico.papel.valor?.role;
  const papelAutorizado = diagnostico.autorizacao.valor?.role;
  const papelResultado: EstadoVisual =
    statusDaConsulta(diagnostico.papel.estado) ??
    (!papelEncontrado ? "Ausente" : papel === "CONECTOR" ? "Correto" : "Divergente");
  const ativoResultado: EstadoVisual =
    statusDaConsulta(diagnostico.perfil.estado) ??
    (!perfilEncontrado ? "Ausente" : diagnostico.perfil.valor?.ativo ? "Correto" : "Divergente");
  const nucleoResultado: EstadoVisual =
    statusDaConsulta(diagnostico.perfil.estado) ??
    (!perfilEncontrado ? "Ausente" : diagnostico.perfil.valor?.nucleo_id ? "Correto" : "Ausente");
  const autorizacaoResultado: EstadoVisual =
    statusDaConsulta(diagnostico.autorizacao.estado) ??
    (!autorizacaoEncontrada
      ? "Ausente"
      : diagnostico.autorizacao.valor?.claimed_by_corresponde === false
        ? "Divergente"
        : diagnostico.autorizacao.valor?.claimed_by_corresponde === null
          ? "Ausente"
          : "Correto");
  const comparacaoResultado: EstadoVisual =
    statusDaConsulta(diagnostico.papel.estado) ??
    statusDaConsulta(diagnostico.autorizacao.estado) ??
    (!papelEncontrado || !autorizacaoEncontrada
      ? "Ausente"
      : papel === papelAutorizado
        ? "Correto"
        : "Divergente");

  return [
    {
      informacao: "Sessão autenticada",
      valor: diagnostico.sessao.valida ? "Válida" : "Não disponível",
      resultado: diagnostico.sessao.valida ? "Correto" : "Não consultado",
    },
    {
      informacao: "user_roles.role (consulta por user_id)",
      valor: valorConsulta(diagnostico.papel, ({ role }) => role),
      resultado: papelResultado,
    },
    {
      informacao: "perfis.ativo",
      valor: valorConsulta(diagnostico.perfil, ({ ativo }) => (ativo ? "Sim" : "Não")),
      resultado: ativoResultado,
    },
    {
      informacao: "perfis.nucleo_id",
      valor: valorConsulta(diagnostico.perfil, ({ nucleo_id }) => nucleo_id ?? "Sem Núcleo"),
      resultado: nucleoResultado,
    },
    {
      informacao: "Registro em conectores_autorizados encontrado",
      valor: valorConsulta(diagnostico.autorizacao, () => "Sim"),
      resultado:
        statusDaConsulta(diagnostico.autorizacao.estado) ??
        (autorizacaoEncontrada ? "Correto" : "Ausente"),
    },
    {
      informacao: "conectores_autorizados.claimed_by",
      valor: valorConsulta(
        diagnostico.autorizacao,
        ({ claimed_by_corresponde }) =>
          claimed_by_corresponde === true
            ? "claimed_by corresponde à conta autenticada"
            : claimed_by_corresponde === false
              ? "claimed_by diverge da conta autenticada"
              : "Autorização ainda não reivindicada",
      ),
      resultado:
        statusDaConsulta(diagnostico.autorizacao.estado) ??
        (!autorizacaoEncontrada || diagnostico.autorizacao.valor?.claimed_by_corresponde === null
          ? "Ausente"
          : diagnostico.autorizacao.valor?.claimed_by_corresponde
            ? "Correto"
            : "Divergente"),
    },
    {
      informacao: "conectores_autorizados.nucleo_id",
      valor: valorConsulta(diagnostico.autorizacao, ({ nucleo_id }) => nucleo_id ?? "Sem Núcleo"),
      resultado:
        statusDaConsulta(diagnostico.autorizacao.estado) ??
        (!autorizacaoEncontrada ? "Ausente" : diagnostico.autorizacao.valor?.nucleo_id ? "Correto" : "Ausente"),
    },
    {
      informacao: "conectores_autorizados.role",
      valor: valorConsulta(diagnostico.autorizacao, ({ role }) => role),
      resultado:
        statusDaConsulta(diagnostico.autorizacao.estado) ??
        (!autorizacaoEncontrada ? "Ausente" : "Correto"),
    },
    {
      informacao: "Correspondência entre os papéis",
      valor:
        !papelEncontrado || !autorizacaoEncontrada
          ? diagnostico.papel.estado !== "consultada" ||
            diagnostico.autorizacao.estado !== "consultada"
            ? "Não foi possível comparar"
            : "Comparação indisponível: falta registro"
          : `${papel} ${papel === papelAutorizado ? "= " : "≠ "}${papelAutorizado}`,
      resultado: comparacaoResultado,
    },
  ];
}

function IconeResultado({ resultado }: { resultado: EstadoVisual }) {
  const Icone =
    resultado === "Correto"
      ? Check
      : resultado === "Divergente"
        ? CircleAlert
        : resultado === "Ausente"
          ? X
          : CircleHelp;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${classesResultado[resultado]}`}
    >
      <Icone className="h-3.5 w-3.5" aria-hidden="true" />
      {resultado}
    </span>
  );
}

const rotulosCausa = {
  papel_incorreto: "1. Papel incorreto ou ausente em user_roles",
  perfil_inexistente_ou_inativo: "2. Perfil inexistente ou inativo",
  nucleo_nao_vinculado: "3. Núcleo Territorial não vinculado",
  nucleo_autorizacao_ausente: "Núcleo Territorial ausente na autorização",
  nucleos_divergentes: "Núcleos do perfil e da autorização divergentes",
  autorizacao_inexistente: "4. Registro de autorização não encontrado",
  papeis_divergentes: "5. Divergência entre os papéis",
  vinculo_claimed_by_divergente: "Vínculo da autorização associado a outra conta",
  vinculo_claimed_by_ausente: "Autorização ainda não reivindicada",
  falha_de_consulta: "6. Falha de permissão ou consulta",
  nenhuma_inconsistencia: "7. Nenhuma inconsistência identificada",
} as const;

export function DiagnosticoPerfilAcesso() {
  const [diagnostico, setDiagnostico] = useState<DiagnosticoPerfilAcesso | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erroExecucao, setErroExecucao] = useState<string | null>(null);

  const atualizar = useCallback(async () => {
    setCarregando(true);
    setErroExecucao(null);
    try {
      setDiagnostico(await obterDiagnosticoPerfilAcesso());
    } catch {
      setErroExecucao(
        "Não foi possível executar o diagnóstico. Tente novamente; nenhuma alteração foi realizada.",
      );
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => {
    void atualizar();
  }, [atualizar]);

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm text-muted-foreground">
            Consulta somente de leitura na sessão autenticada atual. As políticas RLS são
            respeitadas.
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            O e-mail e dados de outros usuários não são consultados. Uma linha sem resultado pode
            estar ausente ou oculta pela RLS; a sessão não consegue distinguir esses casos.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          onClick={() => void atualizar()}
          disabled={carregando}
        >
          <RefreshCw className={`mr-2 h-4 w-4 ${carregando ? "animate-spin" : ""}`} />
          Atualizar diagnóstico
        </Button>
      </div>

      {erroExecucao ? (
        <p
          role="alert"
          className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive"
        >
          {erroExecucao}
        </p>
      ) : null}
      {diagnostico ? (
        <>
          <div className="panel overflow-hidden rounded-xl">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[42rem] border-collapse text-left text-sm">
                <thead className="bg-secondary/70 text-xs uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Informação</th>
                    <th className="px-4 py-3 font-semibold">Valor encontrado</th>
                    <th className="px-4 py-3 font-semibold">Resultado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {linhasDoDiagnostico(diagnostico).map((linha) => (
                    <tr key={linha.informacao}>
                      <th scope="row" className="px-4 py-3 font-medium">
                        {linha.informacao}
                      </th>
                      <td className="max-w-xl break-all px-4 py-3 text-muted-foreground">
                        {linha.valor}
                      </td>
                      <td className="px-4 py-3">
                        <IconeResultado resultado={linha.resultado} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <section className="panel space-y-2 rounded-xl p-4" aria-live="polite">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-semibold">Resultado: {diagnostico.situacao}</h2>
              {diagnostico.causas.map((causa) => (
                <span
                  key={causa}
                  className="rounded-full bg-secondary px-2.5 py-1 text-xs text-muted-foreground"
                >
                  {rotulosCausa[causa]}
                </span>
              ))}
            </div>
            <p className="text-sm text-muted-foreground">{diagnostico.conclusao}</p>
            <p className="text-xs text-muted-foreground">
              Última verificação: {new Date(diagnostico.verificadoEm).toLocaleString("pt-BR")}
            </p>
          </section>
        </>
      ) : carregando ? (
        <p className="panel rounded-xl p-5 text-sm text-muted-foreground">
          Consultando a sessão e os registros associados…
        </p>
      ) : null}
    </section>
  );
}
