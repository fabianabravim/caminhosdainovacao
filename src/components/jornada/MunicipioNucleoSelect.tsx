import { useEffect, useRef } from "react";
import { municipiosDoNucleo } from "@/data/municipiosNucleo";

const inputClass =
  "min-h-11 w-full rounded-md border border-border/80 bg-surface px-3.5 py-2.5 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/10 disabled:cursor-not-allowed disabled:opacity-60";

export function MunicipioNucleoSelect({
  id,
  nucleoId,
  value,
  onChange,
  label = "Município",
}: {
  id: string;
  nucleoId: string;
  value: string;
  onChange: (municipio: string) => void;
  label?: string;
}) {
  const municipios = municipiosDoNucleo(nucleoId);
  const nucleoAnterior = useRef(nucleoId);
  const municipioLegado = Boolean(value) && !municipios.includes(value);

  useEffect(() => {
    if (nucleoAnterior.current !== nucleoId) {
      nucleoAnterior.current = nucleoId;
      onChange("");
    }
  }, [nucleoId, onChange]);

  const mensagem = !nucleoId
    ? "Selecione primeiro o Núcleo Territorial."
    : municipioLegado && municipios.length === 0
      ? `Não há municípios cadastrados para este Núcleo. O município anterior “${value}” foi preservado; não é possível enviar a entrevista.`
      : municipios.length === 0
        ? "Não há municípios cadastrados para este Núcleo. Não é possível enviar a entrevista."
        : municipioLegado
          ? `O município “${value}” consta no registro anterior, mas não está associado atualmente a este Núcleo. O dado foi preservado; selecione um município da lista para enviar.`
          : null;

  return (
    <label className="block text-sm font-medium" htmlFor={id}>
      {label}{" "}
      <span className="text-destructive" aria-hidden="true">
        *
      </span>
      <select
        id={id}
        className={`${inputClass} mt-1.5`}
        value={municipioLegado ? "" : value}
        disabled={!nucleoId || municipios.length === 0}
        required
        aria-describedby={mensagem ? `${id}-ajuda` : undefined}
        onChange={(event) => onChange(event.target.value)}
      >
        <option value="">
          {nucleoId ? "Selecione o município" : "Selecione primeiro o Núcleo Territorial"}
        </option>
        {municipios.map((municipio) => (
          <option key={municipio} value={municipio}>
            {municipio}
          </option>
        ))}
      </select>
      {mensagem ? (
        <span
          id={`${id}-ajuda`}
          className={`mt-1.5 block text-xs leading-relaxed ${municipioLegado ? "text-amber-800" : "text-muted-foreground"}`}
          role={municipioLegado || municipios.length === 0 ? "status" : undefined}
        >
          {mensagem}
        </span>
      ) : null}
    </label>
  );
}
