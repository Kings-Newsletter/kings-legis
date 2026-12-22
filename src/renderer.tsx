import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import React from "react";
import { renderToPipeableStream } from "react-dom/server";
import { PassThrough } from "node:stream";
import type { Request, Response } from "express";
import RootLayout, { metadata as metadataLayout } from "../app/layout";
import NotFound from "../app/not-found";
import { renderizarIlhas } from "./islands/server";
import { ColetorDeIlhas, type IlhaColetada } from "./islands/shared";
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
    const mod = await load() as { default: React.ComponentType<any>; metadata?: Metadados; generateMetadata?: (props: any) => Promise<Metadados> };
    const props = { params: Promise.resolve(params), searchParams: Promise.resolve(Object.fromEntries(new URL(req.originalUrl, "http://localhost").searchParams)) };
    let metadata: Metadados | undefined;
    let page: React.ReactNode;
    try {
      // generateMetadata também pode chamar notFound() ou permanentRedirect().
      metadata = mod.generateMetadata ? await mod.generateMetadata(props) : mod.metadata;
      page = await (mod.default as any)(props);
    } catch (error) {
      const status = (error as { status?: number; destination?: string } | null)?.status;
      const destination = (error as { destination?: string } | null)?.destination;
      if (status === 308 && destination) {
        res.redirect(308, destination);
        return;
      }
      if (status === 404) { await renderNotFound(res); return; }
      throw error;
    }
    await sendDocument(res, 200, page, metadata);
    return;
  }
  await renderNotFound(res);
}

/**
 * Acrescenta ?v=<hash do conteúdo> à URL. Quando o arquivo muda, a URL muda, e nem o
 * Cloudflare nem o navegador conseguem servir a cópia antiga.
 */
const versoes = new Map<string, string>();
function comVersao(url: string): string {
  let versao = versoes.get(url);
  if (versao === undefined) {
    versao = "";
    let pasta = path.dirname(fileURLToPath(import.meta.url));
    // No build este módulo fica em dist/server ou dist/server/chunks.
    for (let i = 0; i < 4 && !versao; i++, pasta = path.dirname(pasta)) {
      try {
        versao = createHash("sha256").update(readFileSync(path.join(pasta, "client", url))).digest("hex").slice(0, 10);
      } catch {
        /* ainda não é a pasta dist: sobe um nível */
      }
    }
    versoes.set(url, versao);
  }
  return versao ? `${url}?v=${versao}` : url;
}

type Metadados = Record<string, any>;

/** Título final como o Next.js fazia: template do layout, `absolute` sem template, default sem título. */
function tituloFinal(metadata?: Metadados): string {
  const base = metadataLayout.title as { default: string; template: string };
  const t = metadata?.title;
  if (typeof t === "string" && t) return base.template.replace("%s", t);
  if (t && typeof t === "object" && typeof t.absolute === "string") return t.absolute;
  return base.default;
}

function urlAbsoluta(caminho: unknown): string | null {
  if (typeof caminho !== "string" && !(caminho instanceof URL)) return null;
  try {
    return new URL(String(caminho), metadataLayout.metadataBase as URL).toString();
  } catch {
    return null;
  }
}

/** Monta o <head> a partir do metadata do layout e da página (o Next.js fazia isso sozinho). */
function montarHead(metadata: Metadados | undefined, stylesheet: string): string {
  const titulo = tituloFinal(metadata);
  const descricao = typeof metadata?.description === "string" ? metadata.description : String(metadataLayout.description ?? "");
  const ogLayout = (metadataLayout.openGraph ?? {}) as Record<string, any>;
  const ogPagina = (metadata?.openGraph ?? {}) as Record<string, any>;
  const og = { ...ogLayout, ...ogPagina };
  const ogTitulo = typeof ogPagina.title === "string" ? ogPagina.title : titulo;
  const ogDescricao = typeof ogPagina.description === "string" ? ogPagina.description : descricao;
  const imagem = (Array.isArray(og.images) ? og.images[0] : og.images) as { url?: string; width?: number; height?: number; alt?: string } | string | undefined;
  const imagemUrl = urlAbsoluta(typeof imagem === "string" ? imagem : imagem?.url);
  const canonica = urlAbsoluta(metadata?.alternates?.canonical);
  const icones = (metadataLayout.icons?.icon ?? []) as { url: string; type?: string; sizes?: string }[];
  const robots = metadata?.robots as { index?: boolean; follow?: boolean } | undefined;
  const meta = (atributo: "name" | "property", chave: string, valor: unknown) =>
    valor === undefined || valor === null || valor === "" ? "" : `<meta ${atributo}="${chave}" content="${escapeXml(String(valor))}">`;
  return [
    `<meta charset="utf-8">`,
    `<meta name="viewport" content="width=device-width, initial-scale=1">`,
    `<title>${escapeXml(titulo)}</title>`,
    meta("name", "description", descricao),
    meta("name", "application-name", metadataLayout.applicationName),
    `<meta name="theme-color" content="#e9ebe8" media="(prefers-color-scheme: light)">`,
    `<meta name="theme-color" content="#0f1418" media="(prefers-color-scheme: dark)">`,
    // Tema salvo pelo botão do cabeçalho: aplicado antes do CSS, para a página não piscar no tema errado.
    `<script>try{var t=localStorage.getItem("tema");if(t==="escuro"||t==="claro")document.documentElement.dataset.tema=t}catch(e){}</script>`,
    robots ? meta("name", "robots", `${robots.index === false ? "noindex" : "index"}, ${robots.follow === false ? "nofollow" : "follow"}`) : "",
    canonica ? `<link rel="canonical" href="${escapeXml(canonica)}">` : "",
    ...icones.map((i) => `<link rel="icon" href="${escapeXml(i.url)}"${i.type ? ` type="${i.type}"` : ""}${i.sizes ? ` sizes="${i.sizes}"` : ""}>`),
    meta("property", "og:type", og.type),
    meta("property", "og:locale", og.locale),
    meta("property", "og:site_name", og.siteName),
    meta("property", "og:title", ogTitulo),
    meta("property", "og:description", ogDescricao),
    meta("property", "og:url", canonica),
    meta("property", "og:image", imagemUrl),
    typeof imagem === "object" ? meta("property", "og:image:width", imagem.width) : "",
    typeof imagem === "object" ? meta("property", "og:image:height", imagem.height) : "",
    typeof imagem === "object" ? meta("property", "og:image:alt", imagem.alt) : "",
    meta("name", "twitter:card", imagemUrl ? "summary_large_image" : "summary"),
    meta("name", "twitter:title", ogTitulo),
    meta("name", "twitter:description", ogDescricao),
    meta("name", "twitter:image", imagemUrl),
    `<link rel="stylesheet" href="${stylesheet}">`,
  ].join("");
}

async function renderNotFound(res: Response) {
  await sendDocument(res, 404, <NotFound />, { title: "Página não encontrada", robots: { index: false, follow: true } });
}

async function sendDocument(res: Response, status: number, page: React.ReactNode, metadata?: Metadados) {
  const ilhas: IlhaColetada[] = [];
  const layout = <ColetorDeIlhas.Provider value={ilhas}>{await (RootLayout as any)({ children: page })}</ColetorDeIlhas.Provider>;
  const html = await new Promise<string>((resolve, reject) => {
    const output = new PassThrough();
    const chunks: Buffer[] = [];
    output.on("data", (chunk: Buffer) => chunks.push(chunk));
    output.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    output.on("error", reject);
    const stream = renderToPipeableStream(layout, {
      onAllReady() { stream.pipe(output); },
      onShellError: reject,
      onError: reject,
    });
  });
  const stylesheet = comVersao("/assets/style.css");
  const clientScript = comVersao("/scripts/site.js");
  const body = renderizarIlhas(html, ilhas);
  const scriptIlhas = ilhas.length ? `<script type="module" src="${comVersao("/assets/ilhas/ilhas.js")}"></script>` : "";
  const documento = body.replace(
    "<head>",
    `<head>${montarHead(metadata, stylesheet)}`,
  ).replace("</body>", `<script defer src="${clientScript}"></script>${scriptIlhas}</body>`);
  res.status(status).type("html").send(/^<!doctype html>/i.test(documento) ? documento : `<!doctype html>${documento}`);
}

function escapeXml(value: string) {
  return value.replace(/[<>&"']/g, (character) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&apos;" })[character]!);
}
