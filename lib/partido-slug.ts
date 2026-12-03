/** Endereço da página de um partido: sigla sem acento, minúscula ("UNIÃO" → "uniao"). */
export function slugPartido(sigla: string) {
  return sigla
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-");
}

/** Chave comum às grafias das fontes: "PC do B", "PCDOB", "União Brasil", "Podemos"... */
export function chaveSigla(sigla: string) {
  const s = sigla.normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  const apelidos: Record<string, string> = { UNIAOBRASIL: "UNIAO", PODEMOS: "PODE", PARTIDONOVO: "NOVO" };
  return apelidos[s] ?? s;
}
