import { cp, mkdir, rm } from "node:fs/promises";
import { build } from "esbuild";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

import { gerarRegistroDeIlhas, pluginIlhas } from "./build-islands.mjs";

const run = promisify(execFile);
await run(process.execPath, ["build-routes.mjs"]);
const clientes = await gerarRegistroDeIlhas();
await rm("dist", { recursive: true, force: true });
await mkdir("dist/server", { recursive: true });
await mkdir("dist/client/assets", { recursive: true });
await cp("public", "dist/client", { recursive: true });
await cp("app/globals.css", "dist/client/assets/style.css");

const alias = { "@": ".", "server-only": "./src/compat/server-only.ts" };

await Promise.all([
  build({
    entryPoints: ["server.ts"],
    outdir: "dist/server",
    entryNames: "server",
    bundle: true,
    splitting: true,
    format: "esm",
    platform: "node",
    target: "node20",
    packages: "external",
    chunkNames: "chunks/[name]-[hash]",
    loader: { ".css": "empty" },
    alias,
    plugins: [pluginIlhas(clientes)],
  }),
  // Bundle do navegador: só o React e os componentes "use client" que viram ilhas.
  build({
    entryPoints: { ilhas: "src/islands/client.tsx" },
    outdir: "dist/client/assets/ilhas",
    bundle: true,
    splitting: true,
    format: "esm",
    platform: "browser",
    target: ["es2022"],
    minify: true,
    sourcemap: true,
    chunkNames: "[name]-[hash]",
    loader: { ".css": "empty" },
    alias,
    define: { "process.env.NODE_ENV": JSON.stringify(process.env.NODE_ENV ?? "production") },
    jsx: "automatic",
  }),
]);
