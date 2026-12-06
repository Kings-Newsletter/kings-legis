import express from "express";
import path from "node:path";
import { installFetchCache } from "./src/compat/fetch-cache";
import { renderRequest } from "./src/renderer";

const root = process.cwd();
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

app.use(express.static(path.join(root, "dist/client"), { maxAge: "1y", immutable: true }));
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
