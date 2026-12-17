import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { classesAbasCentral } from "@/data/centralAprovacoes.jornadas";

describe("abas compartilhadas", () => {
  it("mantém a aba ativa acessível e oculta visualmente a barra de rolagem", () => {
    render(
      <Tabs defaultValue="todas">
        <TabsList aria-label="Abas de exemplo" className="w-full overflow-x-auto">
          <TabsTrigger value="todas" className="min-h-11">Todas</TabsTrigger>
          <TabsTrigger value="ouvir" className="min-h-11">Ouvir</TabsTrigger>
          <TabsTrigger value="traduzir" className="min-h-11">Traduzir</TabsTrigger>
        </TabsList>
        <TabsContent value="todas">Conteúdo geral</TabsContent>
        <TabsContent value="ouvir">Conteúdo Ouvir</TabsContent>
        <TabsContent value="traduzir">Conteúdo Traduzir</TabsContent>
      </Tabs>,
    );

    const tablist = screen.getByRole("tablist", { name: "Abas de exemplo" });
    expect(tablist.className).toContain("scrollbar-hidden");
    expect(screen.getByRole("tab", { name: "Todas" }).getAttribute("aria-selected")).toBe("true");
    expect(screen.getByRole("tab", { name: "Todas" }).className).toContain("min-h-11");
  });

  it("mantém as cinco abas da Central visíveis em uma grade mobile de três colunas", () => {
    render(
      <Tabs defaultValue="todas">
        <TabsList aria-label="Filas da Central de aprovações" className={classesAbasCentral}>
          {["Todas", "Reconhecer", "Ouvir", "Traduzir", "Articular"].map((nome) => <TabsTrigger key={nome} value={nome.toLowerCase()} className="min-h-11 w-full">{nome}</TabsTrigger>)}
        </TabsList>
      </Tabs>,
    );
    const lista = screen.getByRole("tablist", { name: "Filas da Central de aprovações" });
    expect(lista.className).toContain("grid-cols-3");
    expect(within(lista).getAllByRole("tab")).toHaveLength(5);
    expect(within(lista).getByRole("tab", { name: "Articular" })).toBeTruthy();
  });
});
