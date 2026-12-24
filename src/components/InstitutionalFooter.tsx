import { Link } from "@tanstack/react-router";
import { Instagram, Youtube } from "lucide-react";

export function InstitutionalFooter({ homeAnchors = false }: { homeAnchors?: boolean }) {
  const prefix = homeAnchors ? "" : "/";
  return (
    <footer className="bg-[var(--brand-dark)] text-primary-foreground font-sans">
      <div className="mx-auto max-w-7xl px-5 pt-14 sm:px-8 sm:pt-16">
        <div className="grid gap-10 pb-12 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,0.8fr)_minmax(0,0.7fr)] lg:gap-12">
          <div className="min-w-0">
            <Link
              to="/"
              aria-label="Caminhos da Inovação — Início"
              className="inline-block max-w-full"
            >
              <img
                src="/assets/marca-horizontal-branco.png"
                alt="Caminhos da Inovação"
                width={1069}
                height={176}
                className="h-auto w-96 max-w-full"
              />
            </Link>
            <p className="mt-6 max-w-lg text-sm leading-7 text-primary-foreground/70">
              Execução: Instituto Jones dos Santos Neves (IJSN) e Governo do Estado do Espírito
              Santo, com apoio da FAPES.
            </p>
          </div>
          <nav aria-label="Navegação do rodapé" className="min-w-0 lg:pt-2">
            <p className="text-xs font-medium uppercase tracking-widest text-primary-foreground/60">
              Navegação
            </p>
            <ul className="mt-6 grid grid-cols-2 gap-x-6 gap-y-4 text-sm leading-6 sm:gap-x-10">
              {[
                { hash: "sobre", label: "Sobre o Projeto" },
                { hash: "inovacao", label: "O que é inovação?" },
                { hash: "territorios", label: "Territórios" },
                { hash: "na-midia", label: "Na Mídia" },
              ].map((n) => (
                <li key={n.hash} className="min-w-0">
                  <a
                    href={`${prefix}/#${n.hash}`}
                    className="text-primary-foreground/80 transition hover:text-primary-foreground focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
                  >
                    {n.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
          <div className="min-w-0 lg:pt-2">
            <p className="text-xs font-medium uppercase tracking-widest text-primary-foreground/60">
              Redes Sociais
            </p>
            <div className="mt-6 flex flex-col items-start gap-3">
              {[
                {
                  href: "https://www.instagram.com/caminhosdainovacao/",
                  label: "Instagram oficial do Caminhos da Inovação",
                  icon: Instagram,
                  text: "@caminhosdainovacao",
                },
                {
                  href: "https://www.youtube.com/@projetocaminhosdainovacao",
                  label: "Canal do YouTube do Caminhos da Inovação",
                  icon: Youtube,
                  text: "@projetocaminhosdainovacao",
                },
              ].map(({ href, label, icon: Icon, text }) => (
                <a
                  key={href}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={label}
                  className="inline-flex w-full max-w-full items-center gap-2 rounded-full border border-primary-foreground/20 bg-primary-foreground/[0.03] px-3 py-2 text-sm font-medium text-primary-foreground/80 transition-colors hover:border-primary-foreground/40 hover:bg-primary-foreground/[0.05] hover:text-primary-foreground focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring sm:w-fit"
                >
                  <Icon aria-hidden="true" className="h-4 w-4 shrink-0" />
                  <span className="truncate">{text}</span>
                </a>
              ))}
            </div>
          </div>
        </div>
        <div
          aria-label="Marcas institucionais"
          className="grid grid-cols-2 items-center justify-items-center gap-x-8 gap-y-10 border-y border-primary-foreground/15 py-10 sm:grid-cols-4 sm:gap-10 sm:py-12"
        >
          <img
            src="/assets/marca-2-linhas-branco.png"
            alt="Caminhos da Inovação"
            width={1920}
            height={678}
            className="h-auto max-h-20 w-full max-w-56 object-contain"
          />
          <img
            src="/assets/ijsn-branco.png"
            alt="Instituto Jones dos Santos Neves (IJSN)"
            width={530}
            height={254}
            className="h-auto max-h-20 w-full max-w-40 object-contain"
          />
          <img
            src="/assets/mci-branco.png"
            alt="MCI — Mobilização Capixaba pela Inovação"
            width={1920}
            height={1310}
            className="h-auto max-h-24 w-full max-w-36 object-contain"
          />
          <img
            src="/assets/governo-es-branco.png"
            alt="Governo do Estado do Espírito Santo"
            width={319}
            height={121}
            className="h-auto max-h-20 w-full max-w-48 object-contain"
          />
        </div>
        <div className="flex flex-col gap-3 py-7 text-xs leading-6 text-primary-foreground/60 sm:flex-row sm:items-center sm:justify-between">
          <p>Instituto Jones dos Santos Neves · Governo do Estado do Espírito Santo</p>
          <p className="flex flex-col gap-1 sm:items-end">
            <span>Contato: Instituto Jones dos Santos Neves (IJSN)</span>
            <a
              href="tel:+552736361633"
              className="w-fit text-primary-foreground/80 underline decoration-primary-foreground/30 underline-offset-4 transition hover:text-primary-foreground focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
            >
              (27) 3636-1633
            </a>
          </p>
        </div>
      </div>
    </footer>
  );
}
