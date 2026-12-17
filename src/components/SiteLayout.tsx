import { PublicHeaderAccessButton } from "./PublicHeaderAccessButton";
import { HomeHeader } from "./home-institutional/HomeHeader";
import { InstitutionalFooter } from "./InstitutionalFooter";
import { HomeFooter } from "./home-institutional/HomeFooter";
import { Link } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";
import { ArrowUpRight, Route as RouteIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
// Logomarcas oficiais enviadas pela equipe — não recriar nem substituir por versões geradas.

const nav = [
  { href: "/#sobre", label: "O Projeto" },
  { href: "/#inovacao", label: "O que é inovação?" },
  { href: "/#territorios", label: "Territórios" },
  { href: "/#na-midia", label: "Na Mídia" },
] as const;

export function RotaAccessButton({ className = "" }: { className?: string }) {
  return (
    <Button asChild className={`rota-access ${className}`}>
      <Link to="/entrar">Entrar na ROTA<ArrowUpRight aria-hidden="true" /></Link>
    </Button>
  );
}


function RotaHeaderLinks({ mobile = false, onNavigate }: { mobile?: boolean; onNavigate?: () => void }) {
  return (
    <>
      <Link to="/" onClick={onNavigate} className={`rota-portal-link ${mobile ? "py-1" : ""}`}>← Voltar ao Portal</Link>
      <PublicHeaderAccessButton className={mobile ? "mt-2" : ""} />
    </>
  );
}

export function SiteLayout({ children, headerVariant = "portal", onHomePresentation }: { children: ReactNode; headerVariant?: "portal" | "rota" | "home"; onHomePresentation?: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div className={headerVariant === "home" ? "home-institutional relative flex min-h-screen flex-col overflow-x-clip bg-background" : "flex min-h-screen flex-col"}>
      <a href="#conteudo" className="sr-only focus:not-sr-only focus:absolute focus:p-3">
        Pular para o conteúdo
      </a>
      {headerVariant === "home" ? <HomeHeader onPresentation={onHomePresentation} /> : <header className="sticky top-0 z-40 border-b border-primary-foreground/10 bg-[var(--brand-dark)] text-primary-foreground">
        <div className={`mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-4 ${headerVariant === "rota" ? "xl:min-h-20" : ""}`}>
          <Link to="/" aria-label="Caminhos da Inovação — Início">
            {/* Versão horizontal (desktop) e versão em duas linhas (telas estreitas), nas proporções originais */}
            <img src="/assets/marca-horizontal-branco.png" alt="Caminhos da Inovação" width={1069} height={176} className="hidden h-12 w-auto sm:block" />
            <img src="/assets/marca-2-linhas-branco.png" alt="Caminhos da Inovação" width={1920} height={678} className="h-11 w-auto sm:hidden" />
          </Link>
          <nav aria-label="Principal" className="hidden items-center gap-3 xl:flex">
            {headerVariant === "rota" ? <RotaHeaderLinks /> : <>
            {nav.map((n) => (
              <a key={n.href} href={n.href} className="text-xs opacity-80 transition hover:text-[var(--energy)] hover:opacity-100">
                {n.label}
              </a>
            ))}
            <Button asChild variant="outline" className="border-gold bg-transparent text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground">
              <Link to="/rota-da-inovacao"><RouteIcon aria-hidden />ROTA da Inovação</Link>
            </Button>
            <RotaAccessButton />
            </>}
          </nav>
          <button
            className="xl:hidden"
            aria-expanded={open}
            aria-label="Abrir menu"
            onClick={() => setOpen(!open)}
          >
            ☰
          </button>
        </div>
        {open && (
          <nav aria-label="Principal móvel" className="flex flex-col gap-3 px-5 pb-5 xl:hidden">
            {headerVariant === "rota" ? <RotaHeaderLinks mobile onNavigate={() => setOpen(false)} /> : <>
            {nav.map((n) => (
              <a key={n.href} href={n.href} onClick={() => setOpen(false)} className="py-1">
                {n.label}
              </a>
            ))}
            <Button asChild variant="outline" className="self-start border-gold bg-transparent text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground">
              <Link to="/rota-da-inovacao" onClick={() => setOpen(false)}><RouteIcon aria-hidden />ROTA da Inovação</Link>
            </Button>
            <RotaAccessButton className="mt-2 self-start" />
            </>}
          </nav>
        )}
      </header>}
      <main id="conteudo" className="flex-1">{children}</main>
      {headerVariant === "home" ? <HomeFooter /> : <InstitutionalFooter homeAnchors={headerVariant === "rota"} />}
    </div>
  );
}

export function PageHeader({ eyebrow, title, intro }: { eyebrow: string; title: string; intro?: string }) {
  return (
    <section className="relative overflow-hidden bg-[var(--brand-dark)] text-primary-foreground">
      <div className="bg-contours absolute inset-0 opacity-60" aria-hidden />
      <div className="relative mx-auto max-w-7xl px-5 py-20">
        <p className="text-xs uppercase tracking-[0.25em] text-[var(--energy)]">{eyebrow}</p>
        <h1 className="mt-3 max-w-3xl text-4xl font-semibold md:text-6xl">{title}</h1>
        {intro && <p className="mt-5 max-w-2xl text-lg opacity-80">{intro}</p>}
      </div>
    </section>
  );
}

export function PendingContent({ label = "Conteúdo institucional em aprovação" }: { label?: string }) {
  return (
    <div className="rounded-xl border border-dashed border-border bg-card p-8 text-muted-foreground">
      <p className="text-xs font-semibold uppercase tracking-widest text-forest">{label}</p>
      <p className="mt-2 text-sm">Esta área será preenchida com o conteúdo oficial aprovado pela equipe do projeto.</p>
    </div>
  );
}
