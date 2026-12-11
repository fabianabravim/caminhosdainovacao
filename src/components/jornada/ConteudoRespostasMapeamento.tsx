import { perguntasPorTipo, type TipoAmbiente } from "@/data/mapeamentoAmbiente";
import type { Json } from "@/integrations/supabase/types";

const rotulosIdentificacao: Record<string, string> = {
  sigla: "Sigla (se houver)",
  tipoOutro: "Tipo de ambiente (especificação)",
  endereco: "Endereço completo",
  anoInicio: "Ano de início das atividades",
  objetivo: "Principal objetivo declarado",
  publicoAlvo: "Público-alvo prioritário",
  publicoAlvoOutro: "Público-alvo (especificação)",
  mantenedor: "Mantenedor ou instituição responsável",
  fontesFinanciamento: "Principais fontes de financiamento",
  fonteFinanciamentoOutra: "Outra fonte de financiamento",
  produtosServicos: "Produtos ou serviços oferecidos",
  produtosServicosOutros: "Outros produtos ou serviços",
};

function registroJson(value: Json | undefined): Record<string, Json | undefined> {
  return value && typeof value === "object" && !Array.isArray(value) ? value : {};
}

function respostaTexto(value: Json | undefined): string {
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean")
    return String(value);
  if (Array.isArray(value)) return value.map(respostaTexto).filter(Boolean).join(", ");
  return "";
}

export function ConteudoRespostas({ resposta, tipo }: { resposta: Json; tipo: TipoAmbiente | null }) {
  const raiz = registroJson(resposta);
  const identificacao = registroJson(raiz["identificacao"]);
  const especificas = registroJson(raiz["especificas"]);
  const perguntas = tipo ? perguntasPorTipo[tipo] : [];
  return (
    <div className="space-y-5">
      <section>
        <h4 className="font-semibold">Identificação geral</h4>
        <dl className="mt-2 grid gap-3 sm:grid-cols-2">
          {Object.entries(identificacao).map(([key, value]) => (
            <div key={key} className="min-w-0">
              <dt className="text-xs font-medium text-muted-foreground">
                {rotulosIdentificacao[key] ?? key}
              </dt>
              <dd className="mt-0.5 break-words text-sm">{respostaTexto(value) || "—"}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section>
        <h4 className="font-semibold">Questionário específico</h4>
        <dl className="mt-2 space-y-3">
          {perguntas.map((pergunta) => {
            const value = especificas[pergunta.id];
            const selected = Array.isArray(value)
              ? value.map(respostaTexto)
              : [respostaTexto(value)];
            const labels = (pergunta.opcoes ?? [])
              .filter((opcao) => selected.includes(opcao.valor))
              .map((opcao) => opcao.rotulo);
            const display = labels.length ? labels.join(", ") : respostaTexto(value);
            const details = Object.entries(especificas)
              .filter(
                ([key]) =>
                  key.startsWith(`${pergunta.id}_detalhe`) || key === `${pergunta.id}_opcao`,
              )
              .map(([key, detail]) => {
                if (key.endsWith("_opcao")) {
                  const option = pergunta.opcoes?.find(
                    (item) => item.valor === respostaTexto(detail),
                  );
                  return option?.rotulo;
                }
                return respostaTexto(detail);
              })
              .filter((detail): detail is string => Boolean(detail));
            const answer =
              pergunta.tipo === "simNaoDetalhe" || pergunta.tipo === "simNaoEscolha"
                ? value === true
                  ? "Sim"
                  : value === false
                    ? "Não"
                    : ""
                : display;
            return (
              <div key={pergunta.id} className="min-w-0">
                <dt className="text-sm font-medium">{pergunta.enunciado}</dt>
                <dd className="mt-0.5 break-words text-sm text-muted-foreground">
                  {[answer, ...details].filter(Boolean).join(" — ") || "—"}
                </dd>
              </div>
            );
          })}
        </dl>
      </section>

      <section>
        <h4 className="font-semibold">Observações finais</h4>
        <p className="mt-1 whitespace-pre-wrap break-words text-sm text-muted-foreground">
          {respostaTexto(raiz["observacoes"]) || "—"}
        </p>
      </section>
    </div>
  );
}
