import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const srcRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const arquivoLegadoDesativado = "ouvir.cancelamento.legacy.ts";
const referenciasSempreProibidas = [
  ["is", "_test"].join(""),
  ["salvar_rascunho_entrevista_ouvir", "_teste"].join(""),
  ["is_global_test", "_connector"].join(""),
  ["ouvir", "_termos"].join(""),
];
const chamadasCancelamentoNaoPublicadas = [
  ["cancelar", "_rascunho_entrevista_ouvir"].join(""),
  ["confirmar_remocao_termo", "_cancelado_ouvir"].join(""),
  ["listar_termos_cancelados", "_pendentes_ouvir"].join(""),
];

function listarFontes(diretorio: string): string[] {
  return readdirSync(diretorio, { withFileTypes: true }).flatMap((entrada) => {
    const caminho = join(diretorio, entrada.name);
    if (entrada.isDirectory()) return listarFontes(caminho);
    return /\.(?:ts|tsx|js|jsx)$/.test(entrada.name) && entrada.name !== "types.ts" ? [caminho] : [];
  });
}

describe("compatibilidade de chamadas com o schema publicado", () => {
  it("não referencia colunas, RPCs ou objetos de migrations pendentes fora do módulo legado isolado", () => {
    const incompatibilidades = listarFontes(srcRoot).flatMap((arquivo) => {
        const conteudo = readFileSync(arquivo, "utf8");
        const referencias = arquivo.endsWith(arquivoLegadoDesativado)
          ? referenciasSempreProibidas
          : [...referenciasSempreProibidas, ...chamadasCancelamentoNaoPublicadas];
        return referencias.filter((referencia) => conteudo.includes(referencia)).map((referencia) => `${arquivo}: ${referencia}`);
      });

    expect(incompatibilidades, "depende de migration não aplicada em produção").toEqual([]);
  });
});
