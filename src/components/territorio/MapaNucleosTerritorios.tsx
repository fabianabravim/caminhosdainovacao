import { useNavigate } from "@tanstack/react-router";
import { useCallback, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import type { ComponentProps } from "react";
import { MapaVivo } from "@/components/home-institutional/MapaVivo";
import { ES_VIEW_HEIGHT, ES_VIEW_WIDTH } from "@/components/home-institutional/geoES";
import { nucleoMap as nucleosDoMapa } from "@/components/home-institutional/nucleos";
import "@/components/home-institutional/home.css";

const desktopQuery = "(min-width: 1024px)";
function subscribeLayout(onChange: () => void) {
  const query = window.matchMedia(desktopQuery);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

export function MapaNucleosTerritorios({ nucleoVinculado }: { nucleoVinculado?: string } = {}) {
  const navigate = useNavigate();
  const [selecionado, setSelecionado] = useState<string | null>(null);
  const [sobPonteiro, setSobPonteiro] = useState<string | null>(null);
  const selecaoToque = useRef<string | null>(null);
  const mapa = useRef<HTMLDivElement>(null);
  const tooltip = useRef<HTMLDivElement>(null);
  const ponteiro = useRef<{ id: string; clientX: number; clientY: number } | null>(null);
  const desktop = useSyncExternalStore(
    subscribeLayout,
    () => window.matchMedia(desktopQuery).matches,
    () => false,
  );

  const posicionar = useCallback(() => {
    if (!mapa.current || !tooltip.current || !ponteiro.current) return;
    const limites = mapa.current.getBoundingClientRect();
    const { width, height } = tooltip.current.getBoundingClientRect();
    const { clientX, clientY } = ponteiro.current;
    const x = Math.max(Math.max(0, limites.left) + 4, Math.min(clientX + 12, Math.min(window.innerWidth, limites.right) - width - 4));
    const y = Math.max(Math.max(0, limites.top) + 4, Math.min(clientY - height - 12, Math.min(window.innerHeight, limites.bottom) - height - 4));
    tooltip.current.style.transform = `translate(${x - limites.left}px, ${y - limites.top}px)`;
  }, []);

  const acompanharPonteiro: NonNullable<ComponentProps<typeof MapaVivo>["onHoverArea"]> = (area) => {
    if (!area) {
      if (selecaoToque.current && window.matchMedia("(hover: none)").matches) return;
      ponteiro.current = null;
      setSobPonteiro(null);
      return;
    }
    ponteiro.current = area;
    setSobPonteiro(area.id);
    posicionar();
  };

  useLayoutEffect(() => {
    if (!sobPonteiro) return;
    posicionar();
    const observador = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(posicionar);
    if (mapa.current) observador?.observe(mapa.current);
    window.addEventListener("resize", posicionar);
    window.addEventListener("scroll", posicionar, true);
    return () => {
      observador?.disconnect();
      window.removeEventListener("resize", posicionar);
      window.removeEventListener("scroll", posicionar, true);
    };
  }, [posicionar, sobPonteiro]);

  const selecionarTerritorio = (id: string) => {
    if (window.matchMedia("(hover: none)").matches && selecionado !== id) {
      selecaoToque.current = id;
      setSelecionado(id);
      setSobPonteiro(id);
      return;
    }
    void navigate({ to: "/territorio/$nucleoId", params: { nucleoId: id } });
  };

  const nome = sobPonteiro ? nucleosDoMapa[sobPonteiro]?.nome : undefined;
  return (
    <div className="relative p-4 sm:p-6">
      <div className="home-institutional min-w-0">
        <div id="territorios">
          <div
            ref={mapa}
            className="home-territory-map relative"
            style={{ aspectRatio: desktop ? `480 / ${ES_VIEW_HEIGHT + 16}` : `${ES_VIEW_WIDTH} / ${ES_VIEW_HEIGHT}` }}
          >
            <MapaVivo
              conexoes={[]}
              selecionado={selecionado ?? nucleoVinculado ?? null}
              onSelecionar={selecionarTerritorio}
              onHoverArea={acompanharPonteiro}
              destaque=""
              territorios
            />
            {nome ? (
              <div ref={tooltip} role="tooltip" className="pointer-events-none absolute left-0 top-0 z-30 w-max max-w-[min(13rem,calc(100vw-1rem))] rounded bg-[#463868] px-2.5 py-1.5 text-xs font-semibold leading-snug text-white shadow-md">
                {nome}
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
