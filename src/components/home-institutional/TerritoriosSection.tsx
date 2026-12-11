import { useEffect, useState, useSyncExternalStore } from "react";
import { useRef } from "react";
import type { ComponentProps } from "react";
import type { Ref } from "react";
import { useLocation } from "@tanstack/react-router";
import { Check, Compass, MapPin, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { MapaVivo } from "./MapaVivo";
import { ES_VIEW_HEIGHT, ES_VIEW_WIDTH } from "./geoES";
import { nucleoMap, nucleos } from "./nucleos";
import {
  fontePreenchida,
  obterConteudoValidado,
  urlReferenciaPublica,
} from "./territorios-conteudo";

const desktopQuery = "(min-width: 1024px)";
function subscribeLayout(onChange: () => void) {
  const query = window.matchMedia(desktopQuery);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

export function TerritoriosSection({ sectionRef }: { sectionRef: Ref<HTMLElement> }) {
  const location = useLocation();
  const [selecionado, setSelecionado] = useState<string | null>(null);
  const [territorioEmFoco, setTerritorioEmFoco] = useState<{ id: string; x: number; y: number } | null>(null);
  const mapaRef = useRef<HTMLDivElement>(null);
  const [modalAberto, setModalAberto] = useState(false);
  const [abaAtiva, setAbaAtiva] = useState<"municipios" | "vocoes" | "potencialidades">(
    "municipios",
  );
  const desktop = useSyncExternalStore(
    subscribeLayout,
    () => window.matchMedia(desktopQuery).matches,
    () => false,
  );
  useEffect(() => {
    const rawSearch = location.search ?? {};
    const searchParams = new URLSearchParams(
      typeof rawSearch === "string"
        ? rawSearch
        : Object.entries(rawSearch).flatMap(([key, value]) => {
            if (value === undefined || value === null) return [];
            const values = Array.isArray(value) ? value : [value];
            return values.map((item) => [key, String(item)] as [string, string]);
          }),
    );
    const nucleoId = searchParams.get("nucleo");
    if (!nucleoId || !nucleoMap[nucleoId]) return;
    setSelecionado(nucleoId);
    setAbaAtiva("municipios");
    setModalAberto(true);
  }, [location.search]);

  const nucleo = selecionado ? nucleoMap[selecionado] : null;
  const conteudo = obterConteudoValidado(selecionado ?? "");
  const municipiosNucleo = nucleo?.municipios?.length
    ? nucleo.municipios
    : conteudo?.composicaoMunicipal?.municipios.map((item) => item.valor) ?? [];
  const vocoesNucleo = nucleo?.vocoes ?? [];
  const potencialidadesNucleo = nucleo?.potencialidades ?? [];
  const abrirModal = (id: string) => {
    setSelecionado(id);
    setAbaAtiva("municipios");
    setModalAberto(true);
  };
  const fecharModal = () => setModalAberto(false);
  const acompanharTerritorio: NonNullable<ComponentProps<typeof MapaVivo>["onHoverArea"]> = (area) => {
    const mapa = mapaRef.current;
    if (!area || !mapa) { setTerritorioEmFoco(null); return; }
    const bounds = mapa.getBoundingClientRect();
    setTerritorioEmFoco({
      id: area.id,
      x: Math.max(8, Math.min(bounds.width - 220, area.clientX - bounds.left + 12)),
      y: Math.max(8, Math.min(bounds.height - 40, area.clientY - bounds.top - 16)),
    });
  };
  const fontes = [
    ...new Map(
      [
        ...(conteudo ? [conteudo.sinteseTerritorial] : []),
        ...(conteudo?.composicaoMunicipal?.municipios ?? []),
        ...(conteudo?.iniciativas ?? []),
        ...(conteudo?.composicaoMunicipal ? [{ fontes: conteudo.composicaoMunicipal.fontes }] : []),
      ]
        .flatMap((item) => item.fontes)
        .filter(fontePreenchida)
        .map((fonte) => [JSON.stringify(fonte), fonte]),
    ).values(),
  ];

  return (
    <section
      ref={sectionRef}
      id="territorios"
      aria-labelledby="home-territory-title"
      className="bg-[var(--paper)] text-[color:var(--paper-foreground)]"
    >
      <div className="home-territory-layout mx-auto max-w-7xl px-5">
        <div className="home-territory-copy">
          <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-[color:var(--violet-mid)]">
            <Compass className="h-4 w-4" aria-hidden="true" /> ES em Rede
          </p>
          <h2 id="home-territory-title" className="mt-5 font-semibold">
            Nosso território.
            <br />
            Muitas rotas.
          </h2>
          <p className="mt-6 text-base leading-relaxed text-[color:var(--paper-muted)]">
            O Espírito Santo reúne diferentes vocações, iniciativas e oportunidades. Por meio de 14
            núcleos territoriais, o Caminhos da Inovação conecta pessoas e fortalece o ecossistema
            de inovação capixaba.
          </p>
        </div>
        <div className="home-territory-explorer">
          <div className="home-territory-map-area">
            <div
              ref={mapaRef}
              className="home-territory-map"
              style={{
                aspectRatio: desktop
                  ? `480 / ${ES_VIEW_HEIGHT + 16}`
                  : `${ES_VIEW_WIDTH} / ${ES_VIEW_HEIGHT}`,
              }}
            >
              <MapaVivo
                conexoes={[]}
                selecionado={selecionado}
                onSelecionar={abrirModal}
                onHoverArea={acompanharTerritorio}
                destaque=""
                territorios
                labels
              />
              {territorioEmFoco ? (
                <div
                  role="tooltip"
                  className="pointer-events-none absolute z-20 max-w-[min(13rem,80%)] rounded-md bg-[#463868] px-3 py-1.5 text-xs font-semibold leading-snug text-white shadow-md"
                  style={{ left: territorioEmFoco.x, top: territorioEmFoco.y }}
                >
                  {nucleoMap[territorioEmFoco.id]?.nome}
                </div>
              ) : null}
            </div>
            <p className="home-territory-source">Fonte cartográfica: GEOBASES / IDAF</p>
          </div>
          <div className="home-territory-index">
            <h3 className="text-sm font-semibold">Explore os Núcleos Territoriais</h3>
            <p className="mt-2 text-sm leading-relaxed text-[color:var(--paper-muted)]">
              Selecione um dos 14 Núcleos para identificar sua localização no mapa do Espírito
              Santo.
            </p>
            <ul className="home-territory-index-list" aria-label="Índice dos núcleos territoriais">
              {nucleos.map((item) => (
                <li key={item.id}>
                  <Button
                    type="button"
                    variant="outline"
                    className="home-territory-index-button"
                    data-nucleo-indice={item.id}
                    aria-pressed={selecionado === item.id}
                    onClick={() => abrirModal(item.id)}
                  >
                    <Check
                      aria-hidden="true"
                      className={selecionado === item.id ? "" : "invisible"}
                    />
                    <span>{item.nome}</span>
                  </Button>
                </li>
              ))}
            </ul>
          </div>
        </div>
        <Dialog open={modalAberto} onOpenChange={(open) => setModalAberto(open)}>
          <DialogContent
            className="max-h-[82dvh] max-w-[min(92vw,720px)] overflow-hidden border border-[var(--border)] bg-white text-[color:var(--brand-dark)] p-0 shadow-[0_24px_60px_rgba(70,56,104,0.20)] [@media(max-width:640px)]:rounded-none md:rounded-xl [&>button]:hidden"
          >
            {nucleo && (
              <>
                <DialogHeader className="border-b border-[var(--border)] bg-[var(--surface)] px-5 pb-4 pt-5 text-left sm:px-6">
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <p className="text-[0.65rem] font-semibold uppercase tracking-[0.24em] text-[color:var(--violet-mid)]">
                        Núcleo territorial
                      </p>
                      <DialogTitle className="mt-2 text-2xl font-semibold text-[color:var(--brand-dark)]">
                        {nucleo.nome}
                      </DialogTitle>
                      <DialogDescription className="mt-3 rounded-lg bg-[#f5f1fb] px-4 py-3 text-sm leading-relaxed text-[color:var(--brand-dark)]">
                        {nucleo.destaque}
                      </DialogDescription>
                    </div>
                    <DialogClose asChild>
                      <button
                        type="button"
                        aria-label="Fechar detalhes do núcleo"
                        className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--paper)] text-[color:var(--brand-dark)] transition hover:bg-[var(--surface-2)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--brand-secondary)]"
                        onClick={fecharModal}
                      >
                        <X className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </DialogClose>
                  </div>
                </DialogHeader>

                <Tabs
                  value={abaAtiva}
                  onValueChange={(value) => setAbaAtiva(value as typeof abaAtiva)}
                  className="max-h-[calc(82dvh-128px)] overflow-hidden"
                >
                  <div className="border-b border-[var(--border)] bg-[var(--surface)] px-5 pt-4 sm:px-6">
                    <TabsList className="grid w-full grid-cols-3 rounded-xl bg-[var(--surface-2)] p-1 text-[color:var(--paper-muted)]">
                      <TabsTrigger
                        value="municipios"
                        className="rounded-lg px-3 py-2 text-xs font-semibold uppercase tracking-[0.08em] data-[state=active]:bg-white data-[state=active]:text-[color:var(--brand-dark)] data-[state=active]:shadow-sm"
                      >
                        Municípios
                      </TabsTrigger>
                      <TabsTrigger
                        value="vocoes"
                        className="rounded-lg px-3 py-2 text-xs font-semibold uppercase tracking-[0.08em] data-[state=active]:bg-white data-[state=active]:text-[color:var(--brand-dark)] data-[state=active]:shadow-sm"
                      >
                        Vocações
                      </TabsTrigger>
                      <TabsTrigger
                        value="potencialidades"
                        className="rounded-lg px-3 py-2 text-xs font-semibold uppercase tracking-[0.08em] data-[state=active]:bg-white data-[state=active]:text-[color:var(--brand-dark)] data-[state=active]:shadow-sm"
                      >
                        Potencialidades
                      </TabsTrigger>
                    </TabsList>
                  </div>

                  <div className="max-h-[calc(82dvh-190px)] overflow-y-auto px-5 pb-5 pt-5 sm:px-6">
                    <TabsContent value="municipios" className="mt-0">
                      <div className="mb-5">
                        <h4 className="text-base font-semibold text-[color:var(--brand-dark)]">
                          Municípios que compõem o Núcleo
                        </h4>
                        <p className="mt-2 text-sm text-[color:var(--paper-muted)]">
                          {municipiosNucleo.length} município{municipiosNucleo.length === 1 ? "" : "s"}
                        </p>
                      </div>
                      {municipiosNucleo.length > 0 ? (
                        <ul className="grid list-none gap-2 p-0 sm:grid-cols-2">
                          {municipiosNucleo.map((municipio, index) => (
                            <li
                              key={`${municipio}-${index}`}
                              className="flex items-start gap-2 rounded-lg border border-[color:var(--border)] bg-[color:var(--surface-2)] px-3 py-2 text-sm leading-relaxed text-[color:var(--brand-dark)] shadow-sm"
                            >
                              <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[color:var(--brand-secondary)]" aria-hidden="true" />
                              <span className="min-w-0 break-words text-[color:var(--brand-dark)] [hyphens:none]">{municipio}</span>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="text-sm text-[color:var(--paper-muted)]">
                          Nenhuma composição municipal cadastrada para este núcleo.
                        </p>
                      )}
                    </TabsContent>

                    <TabsContent value="vocoes" className="mt-0">
                      <div className="mb-5">
                        <h4 className="text-base font-semibold text-[color:var(--brand-dark)]">
                          Vocações econômicas
                        </h4>
                      </div>
                      {vocoesNucleo.length > 0 ? (
                        <ul className="grid list-none gap-2 p-0">
                          {vocoesNucleo.map((vocoes, index) => (
                            <li
                              key={`${vocoes}-${index}`}
                              className="flex items-start gap-2 rounded-lg border border-[color:var(--border)] bg-[color:var(--surface-2)] px-3 py-2 text-sm leading-relaxed text-[color:var(--brand-dark)]"
                            >
                              <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[color:var(--brand-secondary)] text-[10px] font-bold text-white">
                                {index + 1}
                              </span>
                              <span className="min-w-0 break-words [hyphens:none]">{vocoes}</span>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="text-sm text-[color:var(--paper-muted)]">
                          Dados de vocações econômicas pendentes de validação documental para este núcleo.
                        </p>
                      )}
                    </TabsContent>

                    <TabsContent value="potencialidades" className="mt-0">
                      <div className="mb-5">
                        <h4 className="text-base font-semibold text-[color:var(--brand-dark)]">
                          Potencialidades do território
                        </h4>
                      </div>
                      {potencialidadesNucleo.length > 0 ? (
                        <ul className="grid list-none gap-2 p-0">
                          {potencialidadesNucleo.map((potencialidade, index) => (
                            <li
                              key={`${potencialidade}-${index}`}
                              className="flex items-start gap-2 rounded-lg border border-[color:var(--border)] bg-[color:var(--surface-2)] px-3 py-2 text-sm leading-relaxed text-[color:var(--brand-dark)]"
                            >
                              <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[color:var(--brand-secondary)] text-[10px] font-bold text-white">
                                {index + 1}
                              </span>
                              <span className="min-w-0 break-words [hyphens:none]">{potencialidade}</span>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="text-sm text-[color:var(--paper-muted)]">
                          Dados de potencialidades pendentes de validação documental para este núcleo.
                        </p>
                      )}
                    </TabsContent>
                  </div>
                </Tabs>

                <div className="border-t border-[var(--border)] bg-[var(--surface)] px-5 py-3 text-right text-[0.65rem] font-medium uppercase tracking-[0.18em] text-[color:var(--paper-muted)] sm:px-6">
                  {nucleo.fonteTerritorial ? (
                    <span title={nucleo.fonteTerritorial}>
                      Fonte: Diagnóstico territorial — Caminhos da Inovação / IJSN
                    </span>
                  ) : (
                    "Caminhos da Inovação · IJSN"
                  )}
                </div>
              </>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </section>
  );
}
