import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { ItemReportarProblema } from "@/components/ItemReportarProblema";
import { LINK_REPORTAR_PROBLEMA, linkReportarProblemaValido } from "./feedback";

afterEach(cleanup);

function menuAberto(link?: string) {
  return render(
    <DropdownMenu open>
      <DropdownMenuTrigger>Menu</DropdownMenuTrigger>
      <DropdownMenuContent>
        {link === undefined ? <ItemReportarProblema /> : <ItemReportarProblema link={link} />}
      </DropdownMenuContent>
    </DropdownMenu>,
  );
}

describe("LINK_REPORTAR_PROBLEMA", () => {
  it("é o formulário do Google Forms, https, sem parâmetros do usuário ou da página", () => {
    expect(LINK_REPORTAR_PROBLEMA).toBe(
      "https://docs.google.com/forms/d/e/1FAIpQLScvyc_6Yfy3cbtLrqebO-llbVKCnRUvrYxKGGws_Q-2hB5fgQ/viewform",
    );
    const url = new URL(LINK_REPORTAR_PROBLEMA);
    expect(url.search).toBe("");
    expect(url.hash).toBe("");
    expect(linkReportarProblemaValido(LINK_REPORTAR_PROBLEMA)).toBe(true);
  });

  it.each([
    ["vazio", ""],
    ["só espaços", "   "],
    ["nulo", null],
    ["indefinido", undefined],
    ["http sem TLS", "http://docs.google.com/forms/d/e/abc/viewform"],
    ["âncora vazia", "#"],
    ["relativo", "/reportar"],
    ["javascript", "javascript:alert(1)"],
    ["placeholder", "https://docs.google.com/forms/PLACEHOLDER"],
    ["marcador", "https://<LINK_DO_FORMULARIO>"],
    ["sem domínio", "https://localhost/form"],
    ["exemplo", "https://example.com/form"],
  ])("considera inválido: %s", (_caso, valor) => {
    expect(linkReportarProblemaValido(valor as string | null | undefined)).toBe(false);
  });
});

describe("ItemReportarProblema", () => {
  it("com link válido, mostra o item como link externo em nova aba", () => {
    menuAberto();
    const item = screen.getByRole("menuitem", { name: "Reportar problema (abre em nova aba)" });
    expect(item.getAttribute("href")).toBe(LINK_REPORTAR_PROBLEMA);
    expect(item.getAttribute("target")).toBe("_blank");
    expect(item.getAttribute("rel")).toBe("noopener noreferrer");
    expect(item.textContent?.trim()).toBe("Reportar problema");
  });

  it.each(["", "http://docs.google.com/forms/x", "https://SEU_LINK_AQUI", "#"])(
    "com link inválido (%j), o item não aparece nem desabilitado",
    (link) => {
      menuAberto(link);
      expect(screen.queryByRole("menuitem")).toBeNull();
      expect(screen.queryByText(/Reportar problema/)).toBeNull();
      expect(document.querySelectorAll('a[href="#"]')).toHaveLength(0);
    },
  );

  it("nenhum link de convite de grupo do WhatsApp foi posto no código", () => {
    const arquivos: string[] = [];
    const visitar = (pasta: string) => {
      for (const nome of readdirSync(pasta)) {
        const caminho = join(pasta, nome);
        if (statSync(caminho).isDirectory()) visitar(caminho);
        else if (/\.(tsx?|css|json)$/.test(nome)) arquivos.push(caminho);
      }
    };
    visitar(resolve(process.cwd(), "src"));
    for (const arquivo of arquivos) expect(readFileSync(arquivo, "utf8"), arquivo).not.toMatch(/chat\.whatsapp\.com/i);
  });
});
