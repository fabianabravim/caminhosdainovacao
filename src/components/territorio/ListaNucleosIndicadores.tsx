import { nucleos } from "@/data/nucleos";

export function ListaNucleosIndicadores() {
  return (
    <ul className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
      {nucleos.map(({ id, nome }) => (
        <li key={id} className="rounded-xl border border-border/70 bg-surface/60 px-3 py-3 text-sm font-medium">
          {nome}
        </li>
      ))}
    </ul>
  );
}
