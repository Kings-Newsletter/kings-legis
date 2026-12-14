/**
 * Endereço local de uma foto oficial: /fotos/<url em base64url>.
 * O servidor baixa a imagem da fonte uma vez, guarda em disco e serve daqui
 * (ver src/fotos.ts). Idempotente: um endereço já local volta igual.
 */
export function fotoLocal<T extends string | null | undefined>(url: T): T {
  if (!url || typeof url !== "string" || !/^https?:\/\//i.test(url)) return url;
  const bytes = new TextEncoder().encode(url.replace(/^http:/i, "https:"));
  let binario = "";
  for (const b of bytes) binario += String.fromCharCode(b);
  const codigo = btoa(binario).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  return `/fotos/${codigo}` as T;
}
