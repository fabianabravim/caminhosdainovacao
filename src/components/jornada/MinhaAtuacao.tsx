import { ArrowRight, CheckCircle2, Compass, FileClock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { rotuloSituacaoAtuacao, type RegistroAtuacao, type SituacaoAtuacao } from "@/data/atuacaoConector";

export function ResumoItem({ valor, rotulo, Icon }: { valor: number; rotulo: string; Icon: typeof Compass }) { return <div className="panel min-w-0 rounded-lg border-l-4 border-l-primary/35 p-4"><Icon className="h-5 w-5 text-primary" /><strong className="mt-5 block font-brand-condensed text-3xl">{valor}</strong><span className="text-xs text-muted-foreground">{rotulo}</span></div>; }
export function CabecalhoSecao({ titulo, texto, compacto = false }: { titulo: string; texto: string; compacto?: boolean }) { return <div className="min-w-0"><h3 className={`${compacto ? "text-base" : "text-lg"} font-semibold`}>{titulo}</h3><p className="mt-0.5 text-sm text-muted-foreground">{texto}</p></div>; }

const estiloSituacao: Record<SituacaoAtuacao, string> = {
  em_analise: "border-glow/50 bg-glow/10 text-glow",
  ajustes_solicitados: "border-amber-400/40 bg-amber-50 text-amber-700",
  aprovado: "border-emerald-400/40 bg-emerald-50 text-emerald-700",
};

const avisoOuvir = <p role="status" className="mt-2 text-xs text-muted-foreground">Não foi possível carregar as entrevistas do Ouvir agora; os números podem estar incompletos.</p>;

/** Contagens de "Minha atuação": atividades, Ambientes, Suporte e entrevistas do Ouvir do próprio autor. */
export function ResumoMinhaAtuacao({ registradas, emAnalise, aprovadas, erroOuvir = false }: { registradas: number; emAnalise: number; aprovadas: number; erroOuvir?: boolean }) {
  return <section>
    <CabecalhoSecao titulo="Minha atuação" texto="Atividades registradas por você no território." />
    <div className="mt-3 grid gap-3 min-[375px]:grid-cols-2 sm:grid-cols-3">
      <ResumoItem valor={registradas} rotulo="Atividades registradas" Icon={Compass} />
      <ResumoItem valor={emAnalise} rotulo="Em análise" Icon={FileClock} />
      <ResumoItem valor={aprovadas} rotulo="Aprovadas" Icon={CheckCircle2} />
    </div>
    {erroOuvir ? avisoOuvir : null}
  </section>;
}

function dataCurta(valor: string) {
  const data = new Date(/^\d{4}-\d{2}-\d{2}$/.test(valor) ? `${valor}T12:00:00` : valor);
  return Number.isNaN(data.getTime()) ? "—" : data.toLocaleDateString("pt-BR");
}

/** Últimos registros do autor nas quatro fontes; linhas informativas, sem link nem edição. */
export function AtividadesRecentesAtuacao({ registros, aoVerTodas, limite = 4 }: { registros: readonly RegistroAtuacao[]; aoVerTodas: () => void; limite?: number }) {
  return <section className="panel overflow-hidden rounded-lg">
    <div className="flex flex-wrap items-end justify-between gap-3 border-b border-border px-5 py-4">
      <CabecalhoSecao titulo="Atividades recentes" texto="Seus últimos registros no território." compacto />
      <Button variant="ghost" onClick={aoVerTodas} className="h-auto shrink-0 p-0 text-xs text-primary">Ver todas <ArrowRight /></Button>
    </div>
    {registros.length ? (
      <ul className="divide-y divide-border/60" aria-label="Atividades recentes">
        {registros.slice(0, limite).map((registro) => (
          <li key={registro.chave} className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 px-5 py-4">
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{registro.titulo}</p>
              <p className="mt-1 break-words text-xs text-muted-foreground">{registro.rotuloTipo} · {dataCurta(registro.data)}</p>
            </div>
            <span className={`h-fit max-w-28 rounded-full border px-2 py-0.5 text-center text-[0.62rem] font-semibold sm:max-w-none ${estiloSituacao[registro.situacao]}`}>
              {rotuloSituacaoAtuacao[registro.situacao]}
            </span>
          </li>
        ))}
      </ul>
    ) : <p className="px-5 py-8 text-center text-sm text-muted-foreground">Nenhuma atividade registrada ainda.</p>}
  </section>;
}
