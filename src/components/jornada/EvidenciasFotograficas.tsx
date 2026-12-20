import { useEffect, useId, useState, type ChangeEvent } from "react";
import { Camera, Images } from "lucide-react";
import { Button } from "@/components/ui/button";
import { criarUuid } from "@/lib/uuid";
import { carregarEvidencias, type ProgressoFoto } from "@/lib/evidenciasFotograficas.browser";
import {
  ACEITAR_FOTOS, MAX_FONTE_FOTO, MAX_FOTOS,
  type EvidenciaFotografica, type FotoFormulario,
} from "@/lib/evidenciasFotograficas";

function Miniatura({ arquivo, url, rotulo }: { arquivo?: File | undefined; url?: string | undefined; rotulo: string }) {
  const [local, setLocal] = useState("");
  useEffect(() => {
    if (!arquivo) return;
    const objeto = URL.createObjectURL(arquivo);
    setLocal(objeto);
    return () => URL.revokeObjectURL(objeto);
  }, [arquivo]);
  const src = arquivo ? local : url;
  return src ? (
    <a href={src} target="_blank" rel="noopener noreferrer" aria-label={`Visualizar ${rotulo}`} className="block overflow-hidden rounded-md border border-border focus-visible:outline-primary">
      <img src={src} alt={rotulo} className="aspect-video w-full bg-muted object-contain" />
    </a>
  ) : null;
}

export function EvidenciasFotograficas({ fotos, aoAlterar, exigirFonte = false, exigirFoto = true, ocupado = false, progresso, erro, titulo, descricao, aviso, mostrarFonteOpcional = false }: {
  fotos: FotoFormulario[];
  aoAlterar: (fotos: FotoFormulario[]) => void;
  exigirFonte?: boolean;
  exigirFoto?: boolean;
  ocupado?: boolean;
  progresso: ProgressoFoto;
  erro?: string | undefined;
  titulo?: string;
  descricao?: string;
  aviso?: string;
  mostrarFonteOpcional?: boolean;
}) {
  const id = useId();
  const [erroSelecao, setErroSelecao] = useState("");
  function selecionar(evento: ChangeEvent<HTMLInputElement>, substituir?: string) {
    const arquivos = Array.from(evento.target.files ?? []);
    evento.target.value = "";
    if (!arquivos.length) return;
    if (fotos.length + arquivos.length - Number(Boolean(substituir)) > MAX_FOTOS) {
      setErroSelecao("Inclua no máximo dez fotos.");
      return;
    }
    if (arquivos.some((arquivo) => !/\.(jpe?g|png|webp)$/i.test(arquivo.name))) {
      setErroSelecao("Selecione imagens JPG, JPEG, PNG ou WEBP.");
      return;
    }
    if (arquivos.some((arquivo) => arquivo.size > 25_000_000)) {
      setErroSelecao("Selecione arquivos originais de até 25 MB para preparar as imagens.");
      return;
    }
    setErroSelecao("");
    const novas = arquivos.map((arquivo) => ({ chave: criarUuid(), arquivo, fonte: "" }));
    aoAlterar(substituir ? fotos.flatMap((foto) => foto.chave === substituir ? novas : [foto]) : [...fotos, ...novas]);
  }

  return (
    <fieldset disabled={ocupado} className="min-w-0 space-y-3 rounded-lg border border-border bg-surface/60 p-3 sm:p-4">
      {titulo ? <legend className="px-1 text-sm font-semibold text-primary">{titulo}</legend> : null}
      <legend aria-hidden={Boolean(titulo)} className={titulo ? "sr-only" : "px-1 text-sm font-semibold text-primary"}>Evidências fotográficas (obrigatórias)</legend>
      {descricao ? <p className="text-xs leading-relaxed text-muted-foreground">{descricao}</p> : null}
      <p aria-hidden={Boolean(descricao)} className={descricao ? "hidden" : "text-xs leading-relaxed text-muted-foreground"}>
        {exigirFoto ? "Anexe pelo menos uma foto para salvar ou enviar o registro. Você pode incluir até dez." : "Anexe imagens quando disponíveis. Você pode adicionar até dez."}
        {exigirFonte ? " Capturas de sites institucionais e imagens documentais são aceitas. Informe a instituição e o link ou a referência do documento." : ""}
      </p>
      {aviso ? <p className="rounded-md border border-amber-500/30 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900">{aviso}</p> : null}
      <div className="flex flex-wrap gap-2">
        <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-md border border-border px-3 text-sm font-medium focus-within:ring-2 focus-within:ring-primary">
          <Camera aria-hidden="true" className="size-4" /> Tirar foto
          <input type="file" accept={ACEITAR_FOTOS} capture="environment" className="sr-only" disabled={fotos.length >= MAX_FOTOS} onChange={selecionar} />
        </label>
        <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-md border border-border px-3 text-sm font-medium focus-within:ring-2 focus-within:ring-primary">
          <Images aria-hidden="true" className="size-4" /> Selecionar da galeria
          <input type="file" accept={ACEITAR_FOTOS} multiple className="sr-only" disabled={fotos.length >= MAX_FOTOS} onChange={selecionar} />
        </label>
      </div>
      <p className="text-xs text-muted-foreground">{fotos.length} de {MAX_FOTOS} fotos</p>
      {fotos.length ? (
        <ul className="grid min-w-0 gap-3 min-[375px]:grid-cols-2">
          {fotos.map((foto, indice) => (
            <li key={foto.chave} className="min-w-0 space-y-2 rounded-md border border-border bg-background p-2.5">
              <Miniatura arquivo={foto.arquivo} url={foto.evidencia?.url} rotulo={`Foto ${indice + 1}`} />
              {exigirFonte || mostrarFonteOpcional || foto.fonte ? (
                <label htmlFor={`${id}-${indice}`} className="block text-xs font-medium">
                  Fonte da foto {indice + 1}
                  <input
                    id={`${id}-${indice}`}
                    maxLength={MAX_FONTE_FOTO}
                    value={foto.fonte}
                    readOnly={Boolean(foto.evidencia)}
                    onChange={(evento) => aoAlterar(fotos.map((item) => item.chave === foto.chave ? { ...item, fonte: evento.target.value } : item))}
                    className="mt-1 min-h-10 w-full rounded-md border border-border bg-background px-2"
                  />
                </label>
              ) : null}
              <div className="flex flex-wrap items-center gap-1.5">
                <label className="inline-flex min-h-10 cursor-pointer items-center rounded-md border border-border px-2 text-xs font-medium focus-within:ring-2 focus-within:ring-primary">
                  Substituir
                  <input aria-label={`Substituir foto ${indice + 1}`} type="file" accept={ACEITAR_FOTOS} className="sr-only" onChange={(evento) => selecionar(evento, foto.chave)} />
                </label>
                <Button type="button" variant="ghost" size="sm" className="min-h-10" aria-label={`Remover foto ${indice + 1}`} onClick={() => {
                  setErroSelecao("");
                  aoAlterar(fotos.filter((item) => item.chave !== foto.chave));
                }}>Remover</Button>
              </div>
              {progresso?.chave === foto.chave ? <p role="status" className="text-xs text-primary">{progresso.mensagem}</p> : null}
            </li>
          ))}
        </ul>
      ) : null}
      {erro || erroSelecao ? <p role="alert" className="text-xs text-destructive">{erro || erroSelecao}</p> : null}
    </fieldset>
  );
}

export function ConsultarEvidenciasFotograficas({ ids }: { ids: string[] }) {
  const [fotos, setFotos] = useState<EvidenciaFotografica[] | null>(null);
  const [estado, setEstado] = useState<"ocioso" | "carregando" | "erro">("ocioso");
  if (!ids.length) return null;
  async function consultar() {
    setEstado("carregando");
    try {
      setFotos(await carregarEvidencias(ids));
      setEstado("ocioso");
    } catch {
      setEstado("erro");
    }
  }
  return (
    <div className="col-span-full min-w-0 space-y-2">
      <Button type="button" variant="outline" size="sm" disabled={estado === "carregando"} onClick={consultar}>
        <Images aria-hidden="true" /> {estado === "carregando" ? "Carregando fotos…" : fotos ? "Atualizar acesso às fotos" : `Ver fotos (${ids.length})`}
      </Button>
      {estado === "erro" ? <p role="alert" className="text-xs text-destructive">Não foi possível abrir as fotos.</p> : null}
      {fotos ? (
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {fotos.map((foto, indice) => (
            <li key={foto.id} className="min-w-0">
              <Miniatura url={foto.url} rotulo={`Evidência fotográfica ${indice + 1}`} />
              {foto.fonte ? <p className="mt-1 break-words text-xs text-muted-foreground">Fonte: {foto.fonte}</p> : null}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
