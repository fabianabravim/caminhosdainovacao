import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Compass, Flag, Route as RouteIcon, User } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

const itens = [
  { to: "/mapa", label: "Territórios", Icon: Compass },
  { to: "/missoes", label: "Missões", Icon: Flag },
  { to: "/jornada", label: "Visão geral", Icon: RouteIcon },
  { to: "/perfil", label: "Perfil", Icon: User },
] as const;

export function BottomNav({ compacta = false }: { compacta?: boolean }) {
  const [visivel, setVisivel] = useState(false);

  useEffect(() => {
    let ativo = true;
    void (async () => {
      const { data: sessao, error: erroSessao } = await supabase.auth.getUser();
      if (erroSessao || !sessao.user) {
        return;
      }

      const { data: papeis, error } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", sessao.user.id);

      if (ativo && !error) {
        const papeisConfirmados = papeis ?? [];
        const perfilRestrito = papeisConfirmados.some(({ role }) => role === "COORDENACAO" || role === "ADMINISTRADOR");
        setVisivel(!perfilRestrito && papeisConfirmados.some(({ role }) => role === "CONECTOR"));
      }
    })();
    return () => { ativo = false; };
  }, []);

  if (!visivel) return null;

  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-border/70 bg-surface/94 shadow-[0_-12px_34px_-24px_color-mix(in_oklab,var(--brand-dark)_38%,transparent)] backdrop-blur-xl">
      <ul className="mx-auto grid max-w-3xl grid-cols-4 px-1 sm:px-3">
        {itens.map(({ to, label, Icon }) => (
          <li key={to}>
            <Link
              to={to}
              className={`tap relative flex min-w-0 flex-col items-center gap-1 px-1 py-2.5 font-medium text-muted-foreground data-[status=active]:text-primary ${to === "/jornada" ? "-translate-y-1" : ""} ${compacta ? "text-[0.58rem] min-[390px]:text-[0.64rem] sm:text-[0.68rem]" : "text-[0.68rem]"}`}
              activeProps={{ className: "text-primary" }}
            >
              {({ isActive }) => (
                <>
                  <span
                    className={
                      isActive
                        ? to === "/jornada"
                          ? "rounded-full bg-primary p-2.5 text-primary-foreground shadow-lg shadow-primary/20"
                          : "rounded-full bg-primary/10 p-1.5 text-primary"
                        : to === "/jornada"
                          ? "rounded-full border border-primary/20 bg-surface p-2.5 text-primary shadow-sm"
                          : "rounded-full p-1.5"
                    }
                  >
                    <Icon className="h-[1.15rem] w-[1.15rem]" strokeWidth={1.9} />
                  </span>
                  <span className="max-w-full truncate">{label}</span>
                </>
              )}
            </Link>
          </li>
        ))}
      </ul>
      <div className="h-[env(safe-area-inset-bottom)]" />
    </nav>
  );
}
