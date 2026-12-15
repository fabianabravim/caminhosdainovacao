import { useMemo, useState } from "react";
import { createFileRoute, Link, Navigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { Activity, ArrowDownToLine, BarChart3, ClipboardCheck, FileText, MapPinned, Users, Workflow } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { MeuNucleoProvider } from "@/context/MeuNucleoContext";
import { useMeuNucleo } from "@/context/meuNucleoBase";
import { obterPainelCoordenacao } from "@/lib/admin.functions";

export const Route = createFileRoute("/_authenticated/coordenacao")({
  head: () => ({ meta: [
    { title: "Painel da Coordenação — ROTA da Inovação" },
    { name: "description", content: "Acompanhamento gerencial de Núcleos, Conectores, registros, aprovações e pontuação oficial." },
  ] }),
  component: () => <MeuNucleoProvider><CoordenacaoPage /></MeuNucleoProvider>,
});

const selectClass = "h-10 rounded-md border border-input bg-background px-3 text-sm";
const tipoNome: Record<string, string> = { atividade: "Atividade ou iniciativa", ambiente: "Ambiente de inovação", suporte: "Mapeamento de suporte", ouvir: "OUVIR" };
const statusNome: Record<string, string> = { rascunho: "Rascunho", enviada: "Enviada", em_validacao: "Aguardando análise", pendente_validacao: "Aguardando análise", ajustes_solicitados: "Em revisão", aprovada: "Aprovado", aprovado: "Aprovado", rejeitada: "Negado" };

function CoordenacaoPage() {
  const { perfil } = useMeuNucleo();
  const consultar = useServerFn(obterPainelCoordenacao);
  const painel = useQuery({ queryKey: ["coordenacao", "painel-operacional"], queryFn: () => consultar(), staleTime: 60_000 });
  const [nucleo, setNucleo] = useState("");
  const [conector, setConector] = useState("");
  const [tipo, setTipo] = useState("");
  const [status, setStatus] = useState("");
  const [periodo, setPeriodo] = useState("365");
  const dados = painel.data;
  const registros = useMemo(() => {
    const limite = periodo === "todos" ? 0 : Date.now() - Number(periodo) * 86_400_000;
    return (dados?.registrosRecentes ?? []).filter((r) =>
      (!nucleo || r.nucleoId === nucleo) && (!conector || r.conectorId === conector)
      && (!tipo || r.tipo === tipo) && (!status || r.status === status)
      && (!limite || new Date(r.criadoEm).getTime() >= limite),
    );
  }, [dados, nucleo, conector, tipo, status, periodo]);
  if (perfil.perfil !== "COORDENACAO" && perfil.perfil !== "ADMINISTRADOR") return <Navigate to="/jornada" replace />;

  function exportar() {
    const linhas = [
      ["Data", "Núcleo", "Conector", "Tipo", "Registro", "Situação"],
      ...registros.map((r) => [r.criadoEm, dados?.porNucleo.find((n) => n.id === r.nucleoId)?.nome ?? "Sem Núcleo", dados?.porConector.find((c) => c.id === r.conectorId)?.nome ?? "Conector", tipoNome[r.tipo] ?? r.tipo, r.titulo, statusNome[r.status] ?? r.status]),
    ];
    const csv = linhas.map((linha) => linha.map((valor) => `"${String(valor).replaceAll('"', '""')}"`).join(";")).join("\r\n");
    const url = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a"); link.href = url; link.download = "rota-registros-oficiais.csv"; link.click(); URL.revokeObjectURL(url);
  }

  return (
    <AppShell titulo="Painel da Coordenação" subtitulo="Gestão e acompanhamento da rede" mostrarPontos={false} ampla jornadaResponsiva>
      <div className="space-y-6">
        <section id="visao-geral" className="relative overflow-hidden rounded-lg bg-brand-dark px-5 py-7 text-primary-foreground sm:px-8">
          <div className="topo-lines absolute inset-0 opacity-35" />
          <div className="relative max-w-3xl">
            <p className="text-[0.65rem] font-semibold uppercase tracking-[0.18em] text-energy">Acompanhamento executivo</p>
            <h2 className="mt-2 font-brand text-3xl font-semibold">Olá, {perfil.nome.split(" ")[0]}.</h2>
            <p className="mt-3 text-sm leading-relaxed text-primary-foreground/75">Uma visão da produção oficial, participação dos Conectores, situação dos Núcleos, análises pendentes e pontuação registrada.</p>
          </div>
        </section>

        <nav aria-label="Áreas da Coordenação" className="panel grid gap-4 rounded-lg p-4 text-sm sm:grid-cols-2 xl:grid-cols-4">
          <div><p className="px-2 pb-1 text-[0.68rem] font-semibold uppercase tracking-wide text-muted-foreground">Gestão da rede</p><Nav href="#visao-geral">Visão geral</Nav><Nav href="#nucleos">Núcleos</Nav><Nav href="#conectores">Conectores</Nav></div>
          <div><p className="px-2 pb-1 text-[0.68rem] font-semibold uppercase tracking-wide text-muted-foreground">Operação</p><Nav href="#ambientes">Ambientes</Nav><Nav href="#atividades">Atividades e iniciativas</Nav><Link className="block rounded-md px-2 py-2 font-medium text-primary hover:bg-primary/5" to="/admin-mapeamentos">Central de aprovações</Link></div>
          <div><p className="px-2 pb-1 text-[0.68rem] font-semibold uppercase tracking-wide text-muted-foreground">Resultados</p><Nav href="#desempenho">Pontuação e desempenho</Nav><Link className="block rounded-md px-2 py-2 font-medium text-primary hover:bg-primary/5" to="/mapa">Mapa dos Núcleos</Link><Link className="block rounded-md px-2 py-2 font-medium text-primary hover:bg-primary/5" to="/relatorios">Indicadores e relatórios</Link></div>
          <div><p className="px-2 pb-1 text-[0.68rem] font-semibold uppercase tracking-wide text-muted-foreground">Histórico</p><Nav href="#historico">Histórico recente</Nav><Nav href="#auditoria">Histórico de análises</Nav></div>
        </nav>

        {painel.isLoading ? <p className="panel rounded-lg p-6 text-sm text-muted-foreground">Consultando dados oficiais da plataforma…</p> : null}
        {painel.error ? <p role="alert" className="rounded-lg border border-destructive/40 bg-destructive/5 p-4 text-sm text-destructive">{painel.error.message}</p> : null}
        {dados ? <>
          {!dados.disponibilidadeFontes.suportes.disponivel || !dados.disponibilidadeFontes.revisoesSuporte.disponivel ? <div role="status" className="rounded-lg border border-amber-500/40 bg-amber-500/5 p-4 text-sm"><p className="font-medium">Parte dos dados de Mapeamento de Suporte não está disponível.</p><p className="mt-1 text-muted-foreground">As demais áreas foram carregadas. Os indicadores afetados aparecem como indisponíveis, não como zero. A consulta usa as permissões atuais da Coordenação.</p>{!dados.disponibilidadeFontes.suportes.disponivel ? <p className="mt-2">Cadastros: {motivoIndisponibilidade(dados.disponibilidadeFontes.suportes.codigo)}</p> : null}{!dados.disponibilidadeFontes.revisoesSuporte.disponivel ? <p className="mt-1">Histórico de análises: {motivoIndisponibilidade(dados.disponibilidadeFontes.revisoesSuporte.codigo)}</p> : null}</div> : null}
          <section aria-label="Indicadores executivos" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Indicador rotulo="Núcleos cadastrados" valor={dados.totalNucleos} detalhe={`${dados.nucleosComMovimento} com registros oficiais`} Icon={MapPinned} />
            <Indicador rotulo="Conectores com acesso ativo" valor={dados.conectoresAtivos} detalhe={`${dados.totalConectores} contas autorizadas vinculadas`} Icon={Users} />
            <Indicador rotulo="Registros aguardando análise" valor={dados.aguardandoAnalise} detalhe="Atividades, ambientes, suporte e OUVIR" Icon={ClipboardCheck} />
            <Indicador rotulo="Pontuação oficial acumulada" valor={`${dados.pontuacaoOficial} pts`} detalhe="Soma do histórico oficial de pontuações" Icon={BarChart3} />
            <Indicador rotulo="Atividades e iniciativas" valor={dados.atividades} detalhe="Registros únicos, inclusive atividade em dupla" Icon={Activity} />
            <Indicador rotulo="Ambientes cadastrados" valor={dados.ambientes} detalhe="Todos os status; ambientes oficiais e únicos" Icon={Workflow} />
            <Indicador rotulo="Mapeamentos de suporte" valor={dados.disponibilidadeFontes.suportes.disponivel ? dados.suportes : "—"} detalhe={dados.disponibilidadeFontes.suportes.disponivel ? "Registros visíveis pela política atual; rascunhos podem não estar incluídos" : "Fonte indisponível nesta consulta"} Icon={FileText} />
            <Indicador rotulo="Entrevistas OUVIR" valor={dados.ouvir} detalhe="Todos os status, sem respostas duplicadas" Icon={Users} />
          </section>

          <section id="desempenho" className="panel rounded-lg p-5">
            <div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="font-semibold">Evolução de registros oficiais</h3><p className="mt-1 text-sm text-muted-foreground">Contagem mensal dos registros únicos por data de criação, nos últimos 12 meses.</p></div><p className="text-xs text-muted-foreground">Consulta atualizada: {new Date().toLocaleString("pt-BR")}</p></div>
            <div className="mt-5 grid h-40 grid-cols-6 items-end gap-2 sm:grid-cols-12" role="img" aria-label="Gráfico de registros oficiais por mês">
              {dados.ultimos12Meses.map((mes) => { const max = Math.max(1, ...dados.ultimos12Meses.map((x) => x.registros)); return <div key={mes.mes} className="flex h-full min-w-0 flex-col items-center justify-end gap-1"><span className="text-[10px] tabular-nums text-muted-foreground">{mes.registros}</span><div className="w-full rounded-t bg-primary/75" style={{ height: `${Math.max(mes.registros ? 8 : 0, mes.registros / max * 100)}%` }} /><span className="text-[9px] text-muted-foreground">{mes.mes.slice(5)}</span></div>; })}
            </div>
            <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground"><span>{dados.registros} registros oficiais</span><span>{dados.aprovados} aprovados</span><span>{dados.emRevisao} em revisão</span><span>Último registro: {dados.ultimaAtualizacao ? new Date(dados.ultimaAtualizacao).toLocaleString("pt-BR") : "nenhum"}</span></div>
          </section>

          <section id="nucleos" className="space-y-3">
            <div><h3 className="font-semibold">Monitoramento dos Núcleos</h3><p className="mt-1 text-sm text-muted-foreground">Cada cadastro conta uma vez para o território, mesmo quando realizado em dupla.</p></div>
            <div className="panel overflow-x-auto rounded-lg"><table className="w-full min-w-[700px] text-left text-sm"><thead className="border-b bg-secondary/40 text-xs text-muted-foreground"><tr><th className="px-4 py-3">Núcleo</th><th className="px-4 py-3">Conectores ativos</th><th className="px-4 py-3">Registros oficiais</th><th className="px-4 py-3">Pendências</th><th className="px-4 py-3">Aprovados</th><th className="px-4 py-3">Pontuação</th><th className="px-4 py-3">Acesso</th></tr></thead><tbody className="divide-y divide-border">{dados.porNucleo.map((n) => <tr key={n.id}><td className="px-4 py-3 font-medium">{n.nome}</td><td className="px-4 py-3">{n.conectoresAtivos}</td><td className="px-4 py-3">{n.registros}</td><td className="px-4 py-3">{n.pendentes}</td><td className="px-4 py-3">{n.aprovados}</td><td className="px-4 py-3">{n.pontuacaoOficial} pts</td><td className="px-4 py-3"><Link className="text-primary underline-offset-4 hover:underline" to="/territorio/$nucleoId" params={{ nucleoId: n.id }}>Ver território</Link></td></tr>)}</tbody></table></div>
          </section>

          <section id="conectores" className="space-y-3">
            <div><h3 className="font-semibold">Acompanhamento dos Conectores</h3><p className="mt-1 text-sm text-muted-foreground">A produção registra autoria; participações em dupla aparecem em coluna separada. “Sem registro” descreve somente o histórico consultado.</p></div>
            <div className="panel overflow-x-auto rounded-lg"><table className="w-full min-w-[820px] text-left text-sm"><thead className="border-b bg-secondary/40 text-xs text-muted-foreground"><tr><th className="px-4 py-3">Conector</th><th className="px-4 py-3">Núcleo</th><th className="px-4 py-3">Acesso</th><th className="px-4 py-3">Registros realizados</th><th className="px-4 py-3">Participações em dupla</th><th className="px-4 py-3">Pontuação individual</th><th className="px-4 py-3">Última movimentação</th><th className="px-4 py-3">Detalhes</th></tr></thead><tbody className="divide-y divide-border">{dados.porConector.map((c) => <tr key={c.id}><td className="px-4 py-3 font-medium">{c.nome}</td><td className="px-4 py-3">{dados.porNucleo.find((n) => n.id === c.nucleoId)?.nome ?? "Sem Núcleo"}</td><td className="px-4 py-3">{c.ativo ? "Ativo" : "Inativo"}</td><td className="px-4 py-3">{c.registrosRealizados}</td><td className="px-4 py-3">{c.participacoesEmDupla}</td><td className="px-4 py-3">{c.pontuacaoOficial} pts</td><td className="px-4 py-3">{c.ultimaMovimentacao ? new Date(c.ultimaMovimentacao).toLocaleDateString("pt-BR") : "Sem registro"}</td><td className="px-4 py-3"><button type="button" className="text-primary underline-offset-4 hover:underline" onClick={() => { setConector(c.id); document.getElementById("historico")?.scrollIntoView({ behavior: "smooth" }); }}>Ver histórico</button></td></tr>)}</tbody></table>{!dados.porConector.length ? <p className="p-5 text-sm text-muted-foreground">Nenhum Conector oficial vinculado foi retornado.</p> : null}</div>
          </section>

          <section id="ambientes" className="grid gap-4 md:grid-cols-2">
            <article className="panel rounded-lg p-5"><h3 className="font-semibold">Ambientes de inovação</h3><p className="mt-1 text-sm text-muted-foreground">{dados.ambientes} cadastro(s) oficial(is), incluídos os diferentes status.</p><Link to="/admin-mapeamentos" className="mt-3 inline-flex min-h-10 items-center text-sm font-medium text-primary underline-offset-4 hover:underline">Consultar fila e detalhes de revisão</Link></article>
            <article id="atividades" className="panel rounded-lg p-5"><h3 className="font-semibold">Atividades, iniciativas e OUVIR</h3><p className="mt-1 text-sm text-muted-foreground">{dados.atividades} atividades, {dados.disponibilidadeFontes.suportes.disponivel ? `${dados.suportes} mapeamentos de suporte` : "mapeamentos de suporte indisponíveis"} e {dados.ouvir} entrevistas OUVIR.</p><div className="mt-3 flex flex-wrap gap-x-5 gap-y-2"><Link to="/relatorios" className="inline-flex min-h-10 items-center text-sm font-medium text-primary underline-offset-4 hover:underline">Abrir relatórios do projeto</Link><Link to="/ouvir-validacao" className="inline-flex min-h-10 items-center text-sm font-medium text-primary underline-offset-4 hover:underline">Validar entrevistas OUVIR</Link></div></article>
          </section>

          <section id="historico" className="space-y-3">
            <div className="flex flex-wrap items-end justify-between gap-3"><div><h3 className="font-semibold">Histórico operacional</h3><p className="mt-1 text-sm text-muted-foreground">Registros oficiais com filtros por período, Núcleo, Conector, tipo e situação.</p></div><button type="button" onClick={exportar} className="inline-flex min-h-10 items-center gap-2 rounded-md border border-input px-3 text-sm font-medium hover:bg-secondary"><ArrowDownToLine className="h-4 w-4" /> Exportar CSV</button></div>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5"><select aria-label="Filtrar período" className={selectClass} value={periodo} onChange={(e) => setPeriodo(e.target.value)}><option value="30">Últimos 30 dias</option><option value="90">Últimos 90 dias</option><option value="365">Últimos 12 meses</option><option value="todos">Todo o período</option></select><select aria-label="Filtrar Núcleo" className={selectClass} value={nucleo} onChange={(e) => setNucleo(e.target.value)}><option value="">Todos os Núcleos</option>{dados.porNucleo.map((n) => <option key={n.id} value={n.id}>{n.nome}</option>)}</select><select aria-label="Filtrar Conector" className={selectClass} value={conector} onChange={(e) => setConector(e.target.value)}><option value="">Todos os Conectores</option>{dados.porConector.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</select><select aria-label="Filtrar tipo de registro" className={selectClass} value={tipo} onChange={(e) => setTipo(e.target.value)}><option value="">Todos os tipos</option>{Object.entries(tipoNome).map(([id, nome]) => <option key={id} value={id}>{nome}</option>)}</select><select aria-label="Filtrar situação" className={selectClass} value={status} onChange={(e) => setStatus(e.target.value)}><option value="">Todas as situações</option>{Object.entries(statusNome).map(([id, nome]) => <option key={id} value={id}>{nome}</option>)}</select></div>
            <p className="text-xs text-muted-foreground">{registros.length} registro(s) encontrados.</p>
            <ul className="panel divide-y divide-border rounded-lg">{registros.slice(0, 100).map((r) => <li key={`${r.tipo}:${r.id}`} className="grid gap-2 p-4 sm:grid-cols-[1fr_1fr_auto] sm:items-center"><div className="min-w-0"><p className="truncate text-sm font-medium">{r.titulo}</p><p className="mt-1 text-xs text-muted-foreground">{tipoNome[r.tipo]} · {dados.porNucleo.find((n) => n.id === r.nucleoId)?.nome ?? "Sem Núcleo"} · {dados.porConector.find((c) => c.id === r.conectorId)?.nome ?? "Conector"}</p></div><p className="text-xs text-muted-foreground">{new Date(r.criadoEm).toLocaleString("pt-BR")}</p><span className="rounded-full bg-secondary px-2.5 py-1 text-xs">{statusNome[r.status] ?? r.status}</span></li>)}</ul>
            {registros.length > 100 ? <p className="text-xs text-muted-foreground">A tabela apresenta os 100 registros mais recentes do resultado; a exportação inclui todos os registros filtrados.</p> : null}
            {!registros.length ? <p className="panel rounded-lg p-5 text-sm text-muted-foreground">Nenhum registro oficial corresponde aos filtros selecionados.</p> : null}
          </section>

          <section id="auditoria" className="space-y-3">
            <div><h3 className="font-semibold">Histórico de análises</h3><p className="mt-1 text-sm text-muted-foreground">Decisões registradas para Ambientes, Suporte e OUVIR, com responsável e justificativa. O histórico original permanece preservado.</p></div>
            {!dados.disponibilidadeFontes.revisoesSuporte.disponivel ? <p role="status" className="rounded-lg border border-amber-500/40 bg-amber-500/5 p-4 text-sm">O histórico de análises de Suporte está indisponível; as decisões das demais fontes continuam listadas abaixo.</p> : null}
            {dados.auditoria.length ? <ul className="panel divide-y divide-border rounded-lg">{dados.auditoria.map((item, index) => <li key={`${item.tipo}-${item.data}-${index}`} className="grid gap-2 p-4 md:grid-cols-[1fr_1fr_auto]"><div><p className="text-sm font-medium">{item.registro}</p><p className="mt-1 text-xs text-muted-foreground">{item.tipo} · {dados.porNucleo.find((n) => n.id === item.nucleoId)?.nome ?? "Sem Núcleo"} · analisado por {item.responsavel}</p></div><div><p className="text-sm">{statusNome[item.decisao] ?? item.decisao}</p><p className="mt-1 text-xs text-muted-foreground">{item.justificativa || "Sem justificativa registrada."}</p></div><time className="text-xs text-muted-foreground">{new Date(item.data).toLocaleString("pt-BR")}</time></li>)}</ul> : <p className="panel rounded-lg p-5 text-sm text-muted-foreground">Ainda não há decisões oficiais registradas nas fontes disponíveis.</p>}
            <p className="text-xs text-muted-foreground">Atividades e iniciativas não possuem trilha de revisão consultável nesta área; as revisões de ambientes, suporte e OUVIR são carregadas das tabelas de histórico correspondentes.</p>
          </section>

          <section className="panel rounded-lg p-5"><h3 className="font-semibold">Escopo e fontes deste painel</h3><p className="mt-2 text-sm leading-relaxed text-muted-foreground">Os totais vêm de autorizações, perfis, atividades, mapeamentos, entrevistas e lançamentos existentes. Registros marcados como teste ou demonstrativos e a conta Conector Teste são excluídos. Pontuação é somada do histórico oficial; a produção territorial conta cada registro uma única vez. “Ativo” corresponde ao status de autorização e perfil da plataforma, não a uma verificação de sessão recente.</p></section>
        </> : null}
      </div>
    </AppShell>
  );
}

function Nav({ href, children }: { href: string; children: string }) { return <a className="block rounded-md px-2 py-2 font-medium text-primary hover:bg-primary/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2" href={href}>{children}</a>; }
function motivoIndisponibilidade(codigo?: string) {
  if (codigo === "42501") return "o banco negou a leitura para a sessão atual (código 42501).";
  if (codigo === "42P01" || codigo === "PGRST205") return "a tabela não está disponível no esquema acessível (código da fonte: " + codigo + ").";
  if (codigo === "42703" || codigo === "PGRST204") return "uma coluna esperada não está disponível (código da fonte: " + codigo + ").";
  return codigo ? `a consulta falhou (código da fonte: ${codigo}).` : "a consulta falhou sem código informado.";
}
function Indicador({ rotulo, valor, detalhe, Icon }: { rotulo: string; valor: string | number; detalhe: string; Icon: typeof Users }) {
  return <article className="panel rounded-lg p-4"><div className="flex items-center justify-between gap-2"><p className="text-xs font-medium text-muted-foreground">{rotulo}</p><Icon className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" /></div><p className="mt-2 text-2xl font-semibold tabular-nums">{valor}</p><p className="mt-1 text-xs text-muted-foreground">{detalhe}</p></article>;
}
