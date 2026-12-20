import { Button } from "@/components/ui/button";

/** Estados intermediários das páginas que retomam um registro pelo id da rota. */
export function AvisoRetomadaRegistro({ estado, aoVoltar }: { estado: "carregando" | "indisponivel"; aoVoltar: () => void }) {
  if (estado === "carregando") {
    return <p role="status" className="panel rounded-lg p-4 text-sm text-muted-foreground">Carregando registro…</p>;
  }
  return <section role="alert" className="panel space-y-3 rounded-lg p-4 text-sm">
    <p>Este registro não foi encontrado ou não está disponível para edição. Consulte Minhas atividades para ver a situação dele.</p>
    <Button type="button" variant="outline" onClick={aoVoltar}>Voltar à Jornada</Button>
  </section>;
}
