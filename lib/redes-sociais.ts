export interface RedeSocial {
  nome: string;
  icone: string;
  usuario: string | null;
}

export function normalizarUrlPublica(valor: string): string | null {
  const informado = valor.trim().replace(/^(?:https?:\/\/)+/i, "https://");
  if (!informado) return null;

  try {
    const url = new URL(/^https?:\/\//i.test(informado) ? informado : `https://${informado}`);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;

    url.hash = "";
    for (const chave of [...url.searchParams.keys()]) {
      if (/^(?:igsh|fbclid|mibextid|gclid|utm_.+)$/i.test(chave)) url.searchParams.delete(chave);
    }
    return url.toString();
  } catch {
    return null;
  }
}

export function identificarRedeSocial(href: string): RedeSocial | null {
  let url: URL;
  try {
    url = new URL(href);
  } catch {
    return null;
  }

  // Subdomínios de idioma e de celular ("pt-br.facebook.com", "m.youtube.com", "vm.tiktok.com") contam como a rede.
  const dominio = url.hostname
    .toLowerCase()
    .replace(/^(?:www|m|mobile|web|vm|business|[a-z]{2}(?:-[a-z]{2})?)\./, "")
    .replace(/^www\./, "");
  let nome: string;
  let icone: string;
  let usuario: string | null = null;
  const partes = url.pathname.split("/").filter(Boolean);

  if (dominio === "instagram.com") {
    nome = "Instagram";
    icone = "IG";
    if (partes[0] && !["p", "reel", "reels", "stories", "explore"].includes(partes[0].toLowerCase())) {
      usuario = `@${partes[0]}`;
    }
  } else if (dominio === "facebook.com" || dominio === "fb.com" || dominio === "fb.me") {
    nome = "Facebook";
    icone = "f";
    usuario = partes[0] && partes[0].toLowerCase() !== "profile.php" ? `@${partes[0]}` : null;
  } else if (dominio === "x.com" || dominio === "twitter.com") {
    nome = "X";
    icone = "X";
    if (partes[0] && !["home", "search", "explore", "i"].includes(partes[0].toLowerCase())) {
      usuario = `@${partes[0]}`;
    }
  } else if (dominio === "youtube.com" || dominio === "youtu.be") {
    nome = "YouTube";
    icone = "▶";
    usuario = partes[0]?.startsWith("@") ? partes[0] : null;
  } else if (dominio === "tiktok.com") {
    nome = "TikTok";
    icone = "♪";
    usuario = partes[0]?.startsWith("@") ? partes[0] : null;
  } else if (dominio === "threads.net" || dominio === "threads.com") {
    nome = "Threads";
    icone = "@";
    usuario = partes[0]?.startsWith("@") ? partes[0] : null;
  } else if (dominio === "linkedin.com") {
    nome = "LinkedIn";
    icone = "in";
    usuario = partes[0] === "in" && partes[1] ? partes[1] : null;
  } else {
    return null;
  }

  return { nome, icone, usuario };
}
