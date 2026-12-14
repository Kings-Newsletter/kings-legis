import express from "express";
import { fileURLToPath } from "node:url";
import path from "node:path";
import "./src/carregar-env";

// Importados depois de carregar o .env: o empacotador sobe imports estáticos para
// antes de qualquer código, e alguns módulos de lib/ leem process.env ao carregar.
const { installFetchCache } = await import("./src/compat/fetch-cache");
const { renderRequest } = await import("./src/renderer");
const { servirFoto } = await import("./src/fotos");
const { servirExplicacaoSenado } = await import("./src/explicacao-senado");

// O build gera o servidor em dist/server/server.js. Resolver os arquivos a
// partir do módulo mantém os assets disponíveis mesmo quando o processo é
// iniciado com outro diretório de trabalho.
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const app = express();
const port = Number(process.env.PORT ?? 3000);
installFetchCache();

app.disable("x-powered-by");
app.use((_, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("X-Frame-Options", "SAMEORIGIN");
  next();
});

app.get("/health", (_req, res) => res.status(200).json({ status: "ok" }));
app.get("/fotos/:codigo", (req, res, next) => {
  servirFoto(req, res).catch(next);
});
app.get("/api/senado/explicacao/:codigo", (req, res, next) => {
  servirExplicacaoSenado(req, res).catch(next);
});

const clientRoot = path.join(root, "dist/client");
app.use(express.static(clientRoot, { index: false }));
app.use("/assets", (_req, res) => res.sendStatus(404));
app.use((req, res, next) => {
  Promise.resolve(renderRequest(req, res)).catch(next);
});

app.use((error: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error("Falha ao atender requisição", error);
  if (!res.headersSent) res.status(500).send("Erro interno do servidor");
});

const server = app.listen(port, "0.0.0.0", () => console.log(`King's Legis ouvindo na porta ${port}`));

process.on("SIGTERM", () => {
  console.log("Encerrando o servidor após SIGTERM.");
  server.close(() => process.exit(0));
});
