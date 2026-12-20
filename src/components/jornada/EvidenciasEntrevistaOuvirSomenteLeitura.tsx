import { useEvidenciasEntrevistaOuvir } from "@/hooks/use-evidencias-entrevista-ouvir";

export function EvidenciasEntrevistaOuvirSomenteLeitura({ entrevistaId }: { entrevistaId: string }) {
  const { evidencias } = useEvidenciasEntrevistaOuvir(entrevistaId);
  if (!evidencias.length) return null;
  return <section className="mt-6 break-inside-avoid">
    <h4 className="font-semibold">Evidências fotográficas</h4>
    <ul className="mt-3 grid gap-3 sm:grid-cols-2">
      {evidencias.map((evidencia, indice) => <li key={evidencia.id} className="min-w-0 rounded-md border border-border/70 p-3">
        <a href={evidencia.url} target="_blank" rel="noopener noreferrer" aria-label={`Visualizar evidência fotográfica ${indice + 1}`} className="block overflow-hidden rounded-md focus-visible:outline-2 focus-visible:outline-primary">
          <img src={evidencia.url} alt={`Evidência fotográfica ${indice + 1}`} className="aspect-video w-full bg-muted object-contain" />
        </a>
        {evidencia.fonte ? <p className="mt-2 break-words text-xs text-muted-foreground">Fonte: {evidencia.fonte}</p> : null}
      </li>)}
    </ul>
  </section>;
}
