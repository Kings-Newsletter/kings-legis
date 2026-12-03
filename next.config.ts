import type { NextConfig } from "next";

/**
 * O portal é servido em https://kingsnewsletter.com/legis.
 * A newsletter faz rewrite do prefixo para este projeto, então não há
 * basePath: as rotas já nascem em app/legis.
 */
const nextConfig: NextConfig = {
  // Serve os assets do Next.js diretamente deste projeto, mesmo quando o HTML
  // é acessado pelo rewrite /legis no domínio principal. Só em produção: os
  // previews e o ambiente local servem os próprios assets, que ainda não
  // existem no domínio de produção.
  assetPrefix: process.env.VERCEL_ENV === "production" ? "https://kings-legis.vercel.app" : undefined,
  reactStrictMode: true,
  poweredByHeader: false,
  async redirects() {
    // A raiz do domínio próprio da Vercel (kings-legis.vercel.app) não tem
    // página: leva quem chega lá para o Legis.
    return [{ source: "/", destination: "/legis", permanent: false }];
  },
  async headers() {
    // Cache das páginas na CDN da Vercel, no mesmo modelo do kings-sports.
    // Nenhuma página é personalizada (sem login, cookies ou headers lidos),
    // então a mesma URL pode ser servida a todos por algum tempo e a Vercel
    // não renderiza a página a cada visita (o limite de CPU é da conta toda).
    //
    // Vercel-CDN-Cache-Control vale só para a CDN da Vercel: o navegador e a
    // Cloudflare continuam sem guardar o HTML.
    const cdn = (seconds: number) => [
      {
        key: "Vercel-CDN-Cache-Control",
        value: `s-maxage=${seconds}, stale-while-revalidate=${seconds * 6}`,
      },
    ];
    return [
      // Início, agenda e resumo de atos oficiais mudam ao longo do dia.
      { source: "/legis", headers: cdn(300) },
      { source: "/legis/:path*", headers: cdn(300) },
      // O aquecimento (chamado pelo kings-worker) precisa rodar sempre: nunca vem do cache da CDN.
      { source: "/legis/api/aquecer", headers: [{ key: "Vercel-CDN-Cache-Control", value: "no-store" }] },
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
        ],
      },
    ];
  },
};

export default nextConfig;
