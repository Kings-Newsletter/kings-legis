import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import type { ReactNode } from "react";

import { ComposicaoProvider } from "@/components/composicao-contexto";
import { GlobalNavigationLoading } from "@/components/layout/global-navigation-loading";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { PopupPolitico } from "@/components/politicos/popup-politico";
import { buscarComposicao } from "@/lib/composicao";
import { site } from "@/lib/site";

import "./globals.css";

const ibmPlexSans = localFont({
  src: "../public/fonts/ibm-plex-sans-latin-wght-normal.woff2",
  variable: "--font-ibm-plex-sans",
  weight: "100 700",
  display: "swap",
});

const spaceGrotesk = localFont({
  src: "../public/fonts/space-grotesk-latin-wght-normal.woff2",
  variable: "--font-space-grotesk",
  weight: "300 700",
  display: "swap",
});

const ibmPlexMono = localFont({
  src: [
    { path: "../public/fonts/ibm-plex-mono-latin-400-normal.woff2", weight: "400" },
    { path: "../public/fonts/ibm-plex-mono-latin-500-normal.woff2", weight: "500" },
  ],
  variable: "--font-ibm-plex-mono",
  display: "swap",
});


export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: {
    default: `${site.name} — ${site.tagline}`,
    template: `%s | ${site.name}`,
  },
  description: site.description,
  applicationName: site.name,
  icons: {
    icon: [{ url: site.icon, type: "image/png", sizes: "768x768" }],
  },
  openGraph: {
    type: "website",
    locale: site.locale,
    siteName: site.name,
    title: `${site.name} — ${site.tagline}`,
    description: site.description,
    images: [
      {
        url: site.logo,
        width: 762,
        height: 445,
        alt: `Logo ${site.name}`,
      },
    ],
  },
};

export const viewport: Viewport = {
  themeColor: "#090a0b",
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  // Composição do Congresso direto da Câmara e do Senado (cache de 6 h no servidor).
  const composicao = await buscarComposicao();

  return (
    <html lang={site.lang} className={`${ibmPlexSans.variable} ${spaceGrotesk.variable} ${ibmPlexMono.variable}`}>
      <body>
        <a href="#conteudo" className="skip-link">
          Pular para o conteúdo
        </a>
        <ComposicaoProvider valor={composicao}>
          <GlobalNavigationLoading />
          <SiteHeader />
          <main id="conteudo">{children}</main>
          <SiteFooter />
          <PopupPolitico />
        </ComposicaoProvider>
      </body>
    </html>
  );
}
