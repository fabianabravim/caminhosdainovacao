import { useCallback, useEffect, useState } from "react";
import useEmblaCarousel from "embla-carousel-react";
import { ArrowLeft, ArrowRight, ExternalLink, Instagram, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { noticias } from "./noticias";
import { publicacoesSociais } from "./publicacoes-sociais";

export function MediaSection() {
  const [viewportRef, api] = useEmblaCarousel({ align: "start", containScroll: "trimSnaps", breakpoints: { "(max-width: 1023px)": { active: false } } });
  const [anterior, setAnterior] = useState(false);
  const [proximo, setProximo] = useState(false);
  const atualizar = useCallback(() => {
    setAnterior(api?.canScrollPrev() ?? false);
    setProximo(api?.canScrollNext() ?? false);
  }, [api]);

  useEffect(() => {
    if (!api) return;
    atualizar();
    api.on("select", atualizar);
    api.on("reInit", atualizar);
    return () => { api.off("select", atualizar); api.off("reInit", atualizar); };
  }, [api, atualizar]);

  const itens = [
    ...noticias.map((item) => ({
      id: item.id, url: item.url, titulo: item.titulo, fonte: item.fonteCurta ?? item.fonte, resumo: item.resumo,
      data: item.data, territorio: item.territorio, imagem: item.imagem,
      plataforma: "noticia" as const,
    })),
    ...publicacoesSociais.filter((item) => item.imagem).map((item) => ({
      id: item.url, url: item.url, titulo: item.titulo ?? (item.plataforma === "instagram" ? "Publicação no Instagram" : "Vídeo no YouTube"), fonte: "Caminhos da Inovação",
      data: item.data, territorio: undefined, imagem: item.imagem, resumo: item.descricao,
      plataforma: item.plataforma,
    })),
  ];
  const unico = itens.length === 1;
  return (
    <section id="na-midia" aria-labelledby="home-media-title" className="home-section-space bg-[var(--surface)] text-foreground">
      <div className="mx-auto max-w-7xl px-5">
        <div className="flex items-end justify-between gap-4">
          <h2 id="home-media-title" className="font-brand-condensed text-[36px] font-semibold leading-tight sm:text-[40px]">Na Mídia</h2>
          {itens.length > 3 && (anterior || proximo) && <div className="hidden gap-2 lg:flex"><Button type="button" variant="outline" size="icon" aria-label="Publicações anteriores" disabled={!anterior} onClick={() => api?.scrollPrev()}><ArrowLeft aria-hidden="true" /></Button><Button type="button" variant="outline" size="icon" aria-label="Próximas publicações" disabled={!proximo} onClick={() => api?.scrollNext()}><ArrowRight aria-hidden="true" /></Button></div>}
        </div>
        <div className="mt-8">
          <div ref={viewportRef} className="lg:overflow-hidden">
            <div className="-ml-5 flex flex-wrap gap-y-5 lg:flex-nowrap lg:touch-pan-y">
              {itens.map((item) => (
                <div key={item.id} className={`min-w-0 flex-[0_0_100%] pl-5 ${unico ? "" : `sm:flex-[0_0_50%] ${itens.length === 2 ? "" : "lg:flex-[0_0_33.333%]"}`}`}>
                  <a href={item.url} target="_blank" rel="noopener noreferrer" className={`group flex h-full flex-col overflow-hidden rounded-xl border border-[#E5E0ED] bg-white shadow-[0_6px_20px_rgba(70,56,104,0.07)] transition-shadow hover:shadow-[0_10px_26px_rgba(70,56,104,0.13)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#6B4FA0] ${unico ? "lg:grid lg:min-h-[320px] lg:grid-cols-[2fr_3fr]" : ""}`}>
                    {item.imagem && <div className={`relative aspect-[16/10] overflow-hidden bg-[#f1edf7] ${unico ? "lg:aspect-auto lg:h-full lg:min-h-[320px]" : ""}`}><img src={item.imagem.src} alt={item.imagem.alt} className={`h-full w-full ${item.plataforma === "noticia" ? "object-cover" : "object-contain"} ${unico ? "lg:absolute lg:inset-0" : ""}`} loading="lazy" />{"credito" in item.imagem && <span className="absolute bottom-0 right-0 bg-[#463868]/90 px-2 py-1 text-[11px] text-white">{item.imagem.credito}</span>}</div>}
                    <div className={`flex flex-1 flex-col p-5 text-[#463868] ${unico ? "lg:justify-center lg:px-8 lg:py-6" : ""}`}>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] font-normal leading-relaxed text-[#6B7280]">{item.plataforma === "instagram" && <Instagram className="h-4 w-4" aria-hidden="true" />}<span>{item.fonte}</span>{item.data && <><span aria-hidden="true">•</span><time dateTime={item.data}>{new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC" }).format(new Date(`${item.data}T00:00:00Z`))}</time></>}</div>
                      <h3 className="mt-3 font-brand text-[22px] font-semibold leading-snug text-[#463868] sm:text-[24px]">{item.titulo}</h3>
                      {item.resumo && <p className="mt-3 text-justify text-[15px] leading-[1.6] text-[#4B5563] [hyphens:none] [text-align-last:left] sm:text-left sm:text-base">{item.resumo}</p>}
                      {item.territorio && <p className="mt-3 flex items-center gap-2 text-sm text-[#6B4FA0]"><MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />Núcleo {item.territorio}</p>}
                      <span className="mt-3 inline-flex items-center gap-2 text-sm font-medium text-[#6B4FA0] group-hover:underline">{item.plataforma === "noticia" ? "Leia a matéria completa" : "Ver publicação"} <ExternalLink className="h-4 w-4" aria-hidden="true" /></span>
                      <span className="sr-only"> (abre em nova aba)</span>
                    </div>
                  </a>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
