import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { pathToFileURL } from "node:url";
import { parseEnv } from "node:util";

const projetoHomologacao = "wvfmmrvyyjnoptafapbg";
const origemHomologacao = `https://${projetoHomologacao}.supabase.co`;
const variaveis = [
  "VITE_SUPABASE_URL",
  "SUPABASE_URL",
  "VITE_SUPABASE_PUBLISHABLE_KEY",
  "SUPABASE_PUBLISHABLE_KEY",
  "SUPABASE_SERVICE_ROLE_KEY",
];

let local;
try {
  local = parseEnv(readFileSync(new URL("../.env.local", import.meta.url), "utf8"));
} catch {
  console.error("Inicialização bloqueada. Configure o .env.local de homologação.");
  process.exit(1);
}

function chaveCompativel(chave, prefixo, papel) {
  if (!chave) return false;
  if (chave.startsWith(prefixo)) return true;
  try {
    const partes = chave.split(".");
    if (partes.length !== 3) return false;
    const dados = JSON.parse(Buffer.from(partes[1], "base64url").toString("utf8"));
    return dados?.ref === projetoHomologacao && dados.role === papel;
  } catch {
    return false;
  }
}

if (variaveis.some((nome) => !local[nome]?.trim()) ||
    ["VITE_SUPABASE_URL", "SUPABASE_URL"].some((nome) =>
      ![origemHomologacao, origemHomologacao + "/"].includes(local[nome])) ||
    !chaveCompativel(local.VITE_SUPABASE_PUBLISHABLE_KEY, "sb_publishable_", "anon") ||
    !chaveCompativel(local.SUPABASE_PUBLISHABLE_KEY, "sb_publishable_", "anon") ||
    !chaveCompativel(local.SUPABASE_SERVICE_ROLE_KEY, "sb_secret_", "service_role")) {
  console.error("Inicialização bloqueada. As URLs e chaves devem vir do .env.local de homologação.");
  process.exit(1);
}

// Vite prioriza o ambiente do processo. Use somente os valores explicitamente
// locais para impedir mistura com o .env, variáveis do terminal e arquivos de modo.
for (const nome of variaveis) process.env[nome] = local[nome];

if (process.argv[2] === "--check") {
  console.log("Configuração local de homologação verificada.");
} else {
  const require = createRequire(import.meta.url);
  const cli = join(dirname(require.resolve("vite/package.json")), "bin", "vite.js");
  process.argv.splice(1, 1, cli, "dev");
  await import(pathToFileURL(cli).href);
}
