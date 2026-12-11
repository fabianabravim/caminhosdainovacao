import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { Menu, X } from "lucide-react";
import { PublicHeaderAccessButton } from "@/components/PublicHeaderAccessButton";
import { Button } from "@/components/ui/button";

const sections = [
  ["#inicio", "Início"],
  ["#sobre", "Sobre o Projeto"],
  ["#jornada", "Nossa ROTA"],
  ["#territorios", "Territórios"],
  ["#conectores", "Inovação em Ação"],
] as const;

export function HomeHeader(_props: { onPresentation?: (() => void) | undefined }) {
  const navigate = useNavigate();
  const [menuAberto, setMenuAberto] = useState(false);
  const toggleRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!menuAberto) return;
    const close = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMenuAberto(false);
        toggleRef.current?.focus();
      }
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [menuAberto]);

  function navigation() {
    return (
      <>
        {sections.map(([href, label]) => (
          <a
            key={href}
            href={href}
            onClick={(event) => {
              setMenuAberto(false);
              if (
                href !== "#jornada" ||
                event.button !== 0 ||
                event.metaKey ||
                event.ctrlKey ||
                event.shiftKey ||
                event.altKey
              )
                return;
              const section = document.getElementById(href.slice(1));
              if (!section) return;
              event.preventDefault();
              const scrollOptions: ScrollIntoViewOptions = {
                behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
                  ? "instant"
                  : "smooth",
                block: "start",
              };
              if (window.location.hash === href) {
                section.scrollIntoView(scrollOptions);
                return;
              }
              void navigate({
                to: "/",
                hash: section.id,
                resetScroll: false,
                hashScrollIntoView: scrollOptions,
              });
            }}
            className="home-menu-link"
          >
            {label}
          </a>
        ))}
        <Button asChild variant="outline" size="sm" className="home-menu-rota">
          <Link to="/rota-da-inovacao" onClick={() => setMenuAberto(false)}>
            ROTA da Inovação
          </Link>
        </Button>
        <PublicHeaderAccessButton className="home-menu-jornada" />
      </>
    );
  }

  return (
    <header className="home-header">
      <div className="home-header-inner">
        <div className="home-header-identification">
          <Link to="/" aria-label="Caminhos da Inovação — Início" className="home-header-project">
            <picture>
              <source media="(min-width: 640px)" srcSet="/assets/marca-horizontal-branco.png" />
              <img
                src="/assets/marca-horizontal-branco.png"
                alt="Caminhos da Inovação"
                width={1069}
                height={176}
              />
            </picture>
          </Link>
        </div>
        <nav aria-label="Navegação principal" className="home-header-desktop">
          {navigation()}
        </nav>
        <Button
          ref={toggleRef}
          variant="ghost"
          size="icon"
          aria-expanded={menuAberto}
          aria-controls="home-mobile-menu"
          aria-label={menuAberto ? "Fechar menu" : "Abrir menu"}
          onClick={() => setMenuAberto((v) => !v)}
          className="home-header-toggle"
        >
          {menuAberto ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
        </Button>
      </div>
      <nav
        id="home-mobile-menu"
        aria-label="Navegação móvel"
        className="home-header-mobile"
        hidden={!menuAberto}
      >
        {navigation()}
      </nav>
    </header>
  );
}
