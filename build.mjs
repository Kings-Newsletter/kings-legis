import { cp, mkdir, rm } from "node:fs/promises";
import { build } from "esbuild";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const run = promisify(execFile);
await run(process.execPath, ["build-routes.mjs"]);
await rm("dist", { recursive: true, force: true });
await mkdir("dist/server", { recursive: true });
await mkdir("dist/client/assets", { recursive: true });
await cp("public", "dist/client", { recursive: true });
await cp("app/globals.css", "dist/client/assets/style.css");
await build({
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
  alias: { "@": ".", "server-only": "./src/compat/server-only.ts" },
});
