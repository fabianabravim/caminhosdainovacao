import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: {
    environment: "jsdom",
    include: [
      "src/components/AppShell.test.tsx",
      "src/components/jornada/RegistroAtividade.test.tsx",
      "src/components/jornada/MapeamentoAmbiente.test.tsx",
      "src/components/jornada/MapeamentoSuporte.test.tsx",
      "src/components/jornada/EtapaOuvir.test.tsx",
      "src/components/jornada/FormularioOuvirRetomada.test.tsx",
      "src/components/jornada/ResponsaveisOuvir.test.tsx",
      "src/components/jornada/RelatorioEntrevistaOuvir.participantes.test.tsx",
      "src/context/MeuNucleoContext.test.tsx",
      "src/routes/-auth-visibility.test.tsx",
      "src/data/*.test.ts",
      "src/lib/diagnosticoPerfilAcesso.test.ts",
    ],
  },
});
