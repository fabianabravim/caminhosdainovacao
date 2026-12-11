import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: { environment: "jsdom", include: ["src/components/jornada/RegistroAtividade.test.tsx", "src/components/jornada/MapeamentoAmbiente.test.tsx", "src/components/jornada/MapeamentoSuporte.test.tsx", "src/components/jornada/EtapaOuvir.test.tsx", "src/context/MeuNucleoContext.test.tsx", "src/routes/-auth-visibility.test.tsx", "src/data/*.test.ts", "src/lib/diagnosticoPerfilAcesso.test.ts"] },
});
