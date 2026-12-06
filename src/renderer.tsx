import React from "react";
import { renderToPipeableStream } from "react-dom/server";
import { PassThrough } from "node:stream";
import type { Request, Response } from "express";
import RootLayout from "../app/layout";
import sitemap from "../app/legis/sitemap";
import { apiModules, pageModules } from "./generated-routes";

function match(pattern: string, pathname: string) {
  const names: string[] = [];
  const source = pattern.split("/").map((part) => {
    if (part.startsWith(":")) { names.push(part.slice(1)); return "([^/]+)"; }
    return part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }).join("/");
  const result = new RegExp(`^${source}/?$`).exec(pathname);
  return result ? Object.fromEntries(names.map((name, index) => [name, decodeURIComponent(result[index + 1]!)])) : null;
}

async function dispatchApi(req: Request, res: Response) {
  for (const [route, load] of Object.entries(apiModules)) {
    const params = match(route, req.path);
    if (!params) continue;
    const module = await load() as Record<string, (request: globalThis.Request, context: { params: Promise<Record<string, string>> }) => Promise<globalThis.Response> | globalThis.Response>;
    const handler = module[req.method.toUpperCase()];
    if (!handler) { res.sendStatus(405); return true; }
    const url = new URL(req.originalUrl, `http://${req.headers.host ?? "localhost"}`);
    const webRequest = new globalThis.Request(url, { method: req.method, headers: req.headers as HeadersInit });
    const response = await handler(webRequest, { params: Promise.resolve(params) });
    res.status(response.status);
    response.headers.forEach((value, key) => res.setHeader(key, value));
    res.send(Buffer.from(await response.arrayBuffer()));
    return true;
  }
  return false;
}

export async function renderRequest(req: Request, res: Response) {
  if (req.path === "/legis/sitemap.xml") {
    const urls = sitemap().map((item) => `<url><loc>${escapeXml(item.url)}</loc>${item.lastModified ? `<lastmod>${item.lastModified.toISOString()}</lastmod>` : ""}${item.changeFrequency ? `<changefreq>${item.changeFrequency}</changefreq>` : ""}${item.priority ? `<priority>${item.priority}</priority>` : ""}</url>`).join("");
    res.type("application/xml").send(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`);
    return;
  }
  if (req.path.startsWith("/legis/api/")) {
    if (await dispatchApi(req, res)) return;
    res.sendStatus(404);
    return;
  }
  if (req.path === "/") { res.redirect(302, "/legis"); return; }
  for (const [route, load] of Object.entries(pageModules)) {
    const params = match(route, req.path);
    if (!params) continue;
    const mod = await load() as { default: React.ComponentType<any>; metadata?: { title?: string; description?: string }; generateMetadata?: (props: any) => Promise<{ title?: string; description?: string }> };
    const props = { params: Promise.resolve(params), searchParams: Promise.resolve(Object.fromEntries(new URL(req.originalUrl, "http://localhost").searchParams)) };
    const metadata = mod.generateMetadata ? await mod.generateMetadata(props) : mod.metadata;
    const title = typeof metadata?.title === "string" ? metadata.title : "King's Legis";
    let page: React.ReactNode;
    try {
      page = await (mod.default as any)(props);
    } catch (error) {
      if ((error as any)?.status === 308 && (error as any)?.destination) {
        res.redirect(308, (error as any).destination);
        return;
      }
      if ((error as any)?.status === 404) { res.sendStatus(404); return; }
      throw error;
    }
    const layout = await (RootLayout as any)({ children: page });
    const body = await new Promise<string>((resolve, reject) => {
      const output = new PassThrough();
      const chunks: Buffer[] = [];
      output.on("data", (chunk: Buffer) => chunks.push(chunk));
      output.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
      output.on("error", reject);
      const stream = renderToPipeableStream(layout, {
        onAllReady() { stream.pipe(output); },
        onError: reject,
      });
    });
    const stylesheet = "/assets/style.css";
    res.status(200).type("html").send(`<!doctype html>${body.replace("<head>", `<head><link rel="stylesheet" href="${stylesheet}"><title>${title}</title><meta name="description" content="${metadata?.description ?? ""}">`)}`);
    return;
  }
  res.status(404).type("html").send("<!doctype html><html lang=pt-BR><title>Não encontrado</title><body><h1>Página não encontrada</h1><a href='/legis'>Voltar ao início</a></body></html>");
}

function escapeXml(value: string) {
  return value.replace(/[<>&"']/g, (character) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&apos;" })[character]!);
}
