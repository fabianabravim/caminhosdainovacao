import { describe, expect, it } from "vitest";
import { nucleos, nucleoMap } from "./nucleos";
import { projetar } from "./geoES";
import { territoriosConteudo } from "./territorios-conteudo";

describe("Composição dos núcleos territoriais", () => {
  it("mantém os 14 identificadores e as referências editoriais", () => {
    expect(nucleos.map(({ id }) => id)).toEqual([
      "vitoria",
      "vila-velha",
      "serra",
      "cariacica",
      "viana-fundao-guarapari",
      "central-serrana",
      "sudoeste-serrana",
      "litoral-sul",
      "centro-sul",
      "caparao",
      "rio-doce",
      "centro-oeste",
      "nordeste",
      "noroeste",
    ]);
    expect(Object.keys(territoriosConteudo)).toEqual(nucleos.map(({ id }) => id));
  });

  it("associa Fundão a Serra e mantém Guarapari e Viana no ID existente", () => {
    expect(nucleoMap["serra"]!.nome).toBe("Serra e Fundão");
    expect(nucleoMap["serra"]!.municipios).toEqual(["Serra", "Fundão"]);
    expect(nucleoMap["viana-fundao-guarapari"]!.nome).toBe("Guarapari e Viana");
    expect(nucleoMap["viana-fundao-guarapari"]!.municipios).toEqual(["Guarapari", "Viana"]);
    expect(
      nucleos.filter((nucleo) => nucleo.municipios?.includes("Fundão")).map(({ id }) => id),
    ).toEqual(["serra"]);
  });

  it("preserva as coordenadas de referência sem calcular novos centroides", () => {
    expect(nucleoMap["serra"]!).toMatchObject(projetar(-40.3074, -20.1288));
    expect(nucleoMap["viana-fundao-guarapari"]).toMatchObject(projetar(-40.4958, -20.3903));
  });
});
