import { useState } from "react";
import { AjudaInovacao } from "@/components/jornada/AjudaInovacao";
import { useRegistroAtividade } from "@/components/jornada/registroAtividadeBase";
import { EtapaOuvir } from "@/components/jornada/EtapaOuvir";
import { useMeuNucleo } from "@/context/meuNucleoBase";
import { movimentosApresentacao } from "@/data/movimentos.apresentacao";
import { movimentoDaMissao } from "@/data/movimentos";
import { apresentacaoDoMovimento, missoesExibidasDoMovimento, textosPontuacaoCartao, type CartaoMissao } from "@/data/missoes.apresentacao";
import { statusMissaoLabel } from "@/data/missoes.config";
import { Button } from "@/components/ui/button";
import type { MissaoTerritorialCalculada, StatusMissao } from "@/types";
import { Building2, Handshake, Plus } from "lucide-react";

const estiloStatus: Record<StatusMissao, string> = {
  nao_iniciada: "border-border/70 bg-surface/60 text-muted-foreground",
  andamento: "border-lilac/50 bg-primary/15 text-lilac",
  validacao: "border-glow/50 bg-glow/10 text-glow",
  ajustes: "border-amber-400/40 bg-amber-50 text-amber-700",
  concluida: "border-emerald-400/40 bg-emerald-50 text-emerald-700",
};

const classeTituloReconhecerOuvir =
  "font-brand-condensed text-2xl font-bold leading-8 tracking-tight text-[#463868] sm:text-[1.75rem] sm:leading-9";

/**
 * Cards das missões do território.
 * Hierarquia: impacto/progresso primeiro; pontuação como camada secundária.
 * Nenhum controle permite avançar a barra manualmente.
 */
export function MissoesTerritorio() {
  const [formularioOuvirAberto, setFormularioOuvirAberto] = useState(false);
  const { missoesPorMovimento } = useMeuNucleo();
  const { abrirMissao } = useRegistroAtividade();

  return (
    <div className="min-w-0 space-y-6">
      {movimentosApresentacao.map((dim) => {
        if (formularioOuvirAberto && dim.id !== "ouvir") return null;
        const missoesDoMovimento = missoesPorMovimento(dim.id);
        const { bloco, missoes } = apresentacaoDoMovimento(dim.id, missoesDoMovimento);
        const idsVisiveis = new Set(missoesExibidasDoMovimento(dim.id).map(({ missaoId }) => missaoId));
        const cartoesVisiveis = bloco?.cartoes.filter((cartao) => cartao.missaoId && idsVisiveis.has(cartao.missaoId));
        const exibeMissoesLegadas = dim.id !== "ouvir";
        const apresentaCartoes = dim.id === "reconhecer";
        return (
          <div key={dim.id}>
            <div className={`mb-2.5 flex flex-wrap items-center justify-between gap-2 ${apresentaCartoes ? "mb-3" : ""}`}>
              <h3 className={`flex items-center gap-2 ${dim.id === "reconhecer" || dim.id === "ouvir" || dim.id === "articular" || dim.id === "traduzir" ? classeTituloReconhecerOuvir : apresentaCartoes ? "text-2xl font-bold tracking-tight text-[#463868] sm:text-[1.75rem]" : `text-[0.72rem] font-semibold uppercase tracking-[0.18em] ${dim.textoClasse}`}`}>
                {dim.id === "reconhecer" || dim.id === "articular" || dim.id === "traduzir" ? (
                  <dim.Icon className={`h-6 w-6 ${dim.id === "articular" ? "text-conectar" : dim.id === "traduzir" ? "text-transformar" : "text-[#7F6AAF]"}`} aria-hidden="true" />
                ) : (
                  <span aria-hidden>{dim.icone}</span>
                )}
                {dim.nome}
              </h3>
            </div>
            {bloco?.subtitulo ? (
              <p className="-mt-1 mb-2 text-sm font-semibold tracking-wide text-[#6B4FA0]">
                {bloco.subtitulo}
              </p>
            ) : null}
            <p className="mb-3 text-sm leading-relaxed text-muted-foreground">{dim.descricao}</p>
            {dim.id === "ouvir" ? <div className="mb-4"><EtapaOuvir compacta aoAbrirFormulario={setFormularioOuvirAberto} /></div> : null}
            {bloco ? (
              <div className="grid min-w-0 auto-rows-fr grid-cols-1 gap-2.5 md:grid-cols-2">
                {cartoesVisiveis?.map((cartao) => {
                  const missao = cartao.missaoId
                    ? missoesDoMovimento.find((m) => m.id === cartao.missaoId)
                    : undefined;
                  return (
                    <CartaoApresentacao
                      key={cartao.chave}
                      cartao={cartao}
                      missao={missao}
                      onRegistrar={() => abrirMissao(cartao.missaoId, cartao.chave === "suporte")}
                    />
                  );
                })}
              </div>
            ) : exibeMissoesLegadas ? (
            <div className="grid min-w-0 grid-cols-1 gap-2.5 md:grid-cols-2 xl:grid-cols-3">
              {missoes.filter((missao) => idsVisiveis.has(missao.id)).map((m) => {
                const concluida = m.status === "concluida";
                const articulacao = movimentoDaMissao(m.id) === "articular";
                return (
                    <article key={m.id} className={`panel flex min-w-0 flex-col rounded-lg border-t-2 p-4 ${dim.bordaClasse}`}>
                    <div className="flex min-w-0 items-start gap-2.5">
                      <span
                        className={`grid h-9 w-9 shrink-0 place-items-center rounded-full text-base ${dim.fundoClasse}`}
                        aria-hidden
                      >
                        {m.icone}
                      </span>
                      <div className="min-w-0 flex-1">
                        <h3 className="text-sm font-semibold [overflow-wrap:anywhere]">
                          {m.titulo}
                        </h3>
                        <p className="mt-1 break-words text-[0.72rem] leading-relaxed text-muted-foreground [overflow-wrap:anywhere]">
                          {m.descricao}
                        </p>
                      </div>
                    </div>

                    {m.id === "des-iniciativa" ? <AjudaInovacao className="mt-3" /> : null}

                    {concluida || m.registrosEmAjuste > 0 || m.registrosEmValidacao > 0 ? (
                      <p className="mt-3 text-[0.7rem] text-muted-foreground">
                        {concluida
                          ? "✓ Missão concluída"
                          : m.registrosEmAjuste > 0
                            ? `${m.registrosEmAjuste} registro(s) aguardando ajustes`
                            : `${m.registrosEmValidacao} registro(s) em validação`}
                      </p>
                    ) : null}

                    <span
                      className={`mt-3 w-fit rounded-full border px-2.5 py-0.5 text-[0.66rem] font-semibold ${estiloStatus[m.status]}`}
                    >
                      {statusMissaoLabel[m.status]}
                    </span>

                    {!concluida ? (
                      <Button
                        type="button"
                        onClick={() => abrirMissao(m.id)}
                        className="tap mt-3 min-h-11 w-full rounded-full bg-primary px-3.5 py-2 text-[0.74rem] font-semibold text-primary-foreground transition-opacity sm:min-h-0"
                      >
                        {m.cta}
                      </Button>
                    ) : null}

                    {/* Gamificação — visualmente secundária */}
                    <div className="mt-3 border-t border-border/50 pt-2.5 text-[0.68rem] text-muted-foreground">
                      {m.conquista && !articulacao ? <p>
                        Conquista: <span className="text-foreground/80">{m.conquista}</span>
                      </p> : null}
                      <p className="mt-0.5">
                        {m.pontuacaoPorRegistro
                          ? `+${m.pontuacao} XP`
                          : concluida ? `🎁 +${m.pontuacao} pts conquistados` : `+${m.pontuacao} pts ao concluir`}
                      </p>
                    </div>
                  </article>
                );
              })}
            </div>
            ) : null}
          </div>
        );
      })}

    </div>
  );
}

/**
 * Cartão de missão em modo apresentação: título, descrição e
 * pontuação informativa. Não exibe metas, barras, percentuais ou conquistas.
 * Quando o cartão representa uma missão já existente, o status vem dela;
 * quando ainda não existe missão correspondente, nenhum status é afirmado.
 */
function CartaoApresentacao({
  cartao,
  missao,
  onRegistrar,
}: {
  cartao: CartaoMissao;
  missao: MissaoTerritorialCalculada | undefined;
  onRegistrar: () => void;
}) {
  const concluida = missao?.status === "concluida";
  const textosPontuacao = textosPontuacaoCartao(cartao);
  return (
    <article className="panel flex h-full min-w-0 flex-col rounded-2xl border border-[#7F6AAF]/20 bg-card p-5 shadow-sm transition-shadow hover:shadow-md">
      <div className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-start gap-3 md:grid-cols-[auto_minmax(0,1fr)_auto]">
        <span
          className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl ${cartao.iconeMissao ? "bg-transformar/15 text-transformar" : "bg-[#7F6AAF]/10 text-[#6B4FA0]"}`}
          aria-hidden="true"
        >
          {cartao.iconeMissao ? cartao.iconeMissao : cartao.chave === "ambientes" ? (
            <Building2 className="h-5 w-5" strokeWidth={2} />
          ) : (
            <Handshake className="h-5 w-5" strokeWidth={2} />
          )}
        </span>
        <div className="col-span-2 row-start-2 min-w-0 pt-0.5 md:col-span-1 md:col-start-2 md:row-start-1">
          <h3 className="text-base font-semibold leading-snug text-[#463868] [overflow-wrap:anywhere]">{cartao.titulo}</h3>
          <p className="mt-1.5 break-words text-sm leading-relaxed text-muted-foreground [overflow-wrap:anywhere]">
            {cartao.descricao}
          </p>
        </div>
        <div className="col-start-2 row-start-1 text-right md:col-start-3">
          <p className="whitespace-nowrap text-lg font-bold leading-tight text-[#6B4FA0]">
            {textosPontuacao.destaque}
          </p>
          {textosPontuacao.auxiliar ? <p className="mt-1 max-w-64 text-[0.68rem] font-medium text-muted-foreground">{textosPontuacao.auxiliar}</p> : null}
        </div>
      </div>

      {missao && (concluida || missao.registrosEmAjuste > 0 || missao.registrosEmValidacao > 0) ? (
        <p className="mt-4 text-xs text-muted-foreground">
          {concluida
            ? "✓ Missão concluída"
            : missao.registrosEmAjuste > 0
              ? `${missao.registrosEmAjuste} registro(s) aguardando ajustes`
              : `${missao.registrosEmValidacao} registro(s) em validação`}
        </p>
      ) : null}

      {missao ? (
        <span
          className={`mt-3 w-fit rounded-full border px-3 py-1 text-xs font-semibold ${estiloStatus[missao.status]}`}
        >
          {statusMissaoLabel[missao.status]}
        </span>
      ) : null}

      <div className="mt-auto pt-4">
        {!concluida ? <Button
          type="button"
          onClick={onRegistrar}
          className="tap min-h-11 w-full rounded-full bg-[#6B4FA0] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#463868]"
        >
          <Plus className="mr-2 h-4 w-4" strokeWidth={2.5} aria-hidden="true" />
          {cartao.cta}
        </Button> : null}
      </div>
    </article>
  );
}
