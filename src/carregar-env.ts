import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

/**
 * O Next.js lia os arquivos .env sozinho; o Express não. Este módulo precisa ser o
 * primeiro import do servidor, porque alguns módulos leem process.env ao carregar.
 *
 * Prioridade (igual à do Next.js): variáveis já definidas no ambiente (painel da
 * hospedagem) > .env.<modo>.local > .env.local > .env.<modo> > .env.
 * process.loadEnvFile nunca sobrescreve uma variável que já existe.
 */
const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const modo = process.env.NODE_ENV === "production" ? "production" : "development";

for (const arquivo of [`.env.${modo}.local`, ".env.local", `.env.${modo}`, ".env"]) {
  const caminho = path.join(raiz, arquivo);
  if (existsSync(caminho)) process.loadEnvFile(caminho);
}
