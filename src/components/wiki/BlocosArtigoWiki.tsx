import type { BlocoWiki } from "@/data/wiki";

function urlExternaValida(url: string | undefined): url is string {
  if (!url?.trim()) return false;
  try {
    return new URL(url).protocol === "https:";
  } catch {
    return false;
  }
}

/** Renderiza os blocos tipados de um artigo (sem Markdown). */
export function BlocosArtigoWiki({ blocos }: { blocos: readonly BlocoWiki[] }) {
  return (
    <div className="space-y-4 text-base leading-relaxed text-foreground">
      {blocos.map((bloco, indice) => {
        const chave = `${bloco.tipo}-${indice}`;
        switch (bloco.tipo) {
          case "paragrafo":
            return <p key={chave} className="break-words">{bloco.texto}</p>;
          case "subtitulo":
            return <h3 key={chave} className="pt-2 text-lg font-semibold leading-snug text-foreground">{bloco.texto}</h3>;
          case "destaque":
            return (
              <p key={chave} className="break-words rounded-md border border-primary/20 bg-primary/5 px-4 py-3 font-medium text-foreground">
                {bloco.texto}
              </p>
            );
          case "lista":
            return (
              <ul key={chave} className="space-y-3">
                {bloco.itens.map((item, i) => (
                  <li key={`${item.termo ?? ""}-${i}`} className="min-w-0 break-words border-t border-border pt-3">
                    {item.termo ? <span className="block font-semibold text-foreground">{item.termo}</span> : null}
                    <span className="block text-muted-foreground">{item.texto}</span>
                  </li>
                ))}
              </ul>
            );
          case "link":
            return (
              <p key={chave} className="break-words text-sm text-muted-foreground" data-bloco-link>
                {bloco.rotulo ? <span className="font-semibold text-foreground">{bloco.rotulo}: </span> : null}
                {urlExternaValida(bloco.url) ? (
                  <a
                    href={bloco.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-medium text-primary underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  >
                    {bloco.texto}
                    <span className="sr-only"> (abre em nova aba)</span>
                  </a>
                ) : (
                  <span>{bloco.texto}</span>
                )}
              </p>
            );
        }
      })}
    </div>
  );
}
