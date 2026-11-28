import { useEffect, useRef, useState } from "react";

/** Tooltip timing and selection for the Home hero; ES em Rede manages its own state. */
export function useHeroMapInteraction() {
  const [popup, setPopup] = useState<string | null>(null);
  const [selecionado, setSelecionado] = useState<string | null>(null);
  const popupRef = useRef<string | null>(null);
  const selecionadoRef = useRef<string | null>(null);
  const hoverRef = useRef<string | null>(null);
  const abrirTimer = useRef<number | null>(null);
  const fecharTimer = useRef<number | null>(null);

  function limparTemporizadores() {
    if (abrirTimer.current !== null) window.clearTimeout(abrirTimer.current);
    if (fecharTimer.current !== null) window.clearTimeout(fecharTimer.current);
    abrirTimer.current = null;
    fecharTimer.current = null;
  }
  function exibir(id: string | null) { popupRef.current = id; setPopup(id); }
  function selecionar(id: string | null) { selecionadoRef.current = id; setSelecionado(id); }

  function alterarHover(id: string | null) {
    limparTemporizadores();
    hoverRef.current = id;
    if (!id) {
      if (!selecionadoRef.current) fecharTimer.current = window.setTimeout(() => exibir(null), 250);
      return;
    }
    if (selecionadoRef.current && selecionadoRef.current !== id) selecionar(null);
    if (popupRef.current === id) return;
    exibir(null);
    abrirTimer.current = window.setTimeout(() => {
      if (hoverRef.current === id) exibir(id);
    }, 350);
  }

  function selecionarNucleo(id: string) {
    limparTemporizadores();
    selecionar(id);
    exibir(id);
  }
  function manterPopup(id: string) {
    limparTemporizadores();
    hoverRef.current = id;
    exibir(id);
  }
  function fechar() {
    limparTemporizadores();
    hoverRef.current = null;
    selecionar(null);
    exibir(null);
  }

  useEffect(() => () => limparTemporizadores(), []);
  return { popup, selecionado, alterarHover, selecionarNucleo, manterPopup, fechar };
}
