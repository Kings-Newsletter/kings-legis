// Visita as páginas principais e baixa todas as fotos que elas usam, para que o
// cache em disco (.cache/) já esteja cheio antes do primeiro visitante.
// Uso: com o servidor no ar, `npm run cache:aquecer` (BASE=http://host:porta opcional).
const BASE = process.env.BASE ?? `http://localhost:${process.env.PORT ?? 3000}`;
const PAGINAS = ["/legis", "/legis/partidos", "/legis/representantes", "/legis/ranking", "/legis/proposicoes", "/legis/agenda", "/legis/quem-decide"];

const fotos = new Set();
const paginas = new Set(PAGINAS);
for (const pagina of PAGINAS) {
  const html = await fetch(BASE + pagina).then((r) => r.text()).catch(() => "");
  for (const [f] of html.matchAll(/\/fotos\/[A-Za-z0-9_-]+/g)) fotos.add(f);
  for (const [, p] of html.matchAll(/href="(\/legis\/partidos\/[^"#?]+)"/g)) paginas.add(p);
}
for (const pagina of paginas) {
  if (PAGINAS.includes(pagina)) continue;
  const html = await fetch(BASE + pagina).then((r) => r.text()).catch(() => "");
  for (const [f] of html.matchAll(/\/fotos\/[A-Za-z0-9_-]+/g)) fotos.add(f);
}

const lista = [...fotos];
let ok = 0;
let falha = 0;
const trabalhar = async () => {
  while (lista.length) {
    const f = lista.pop();
    const r = await fetch(BASE + f).catch(() => null);
    if (r?.ok) ok++;
    else falha++;
    await r?.arrayBuffer().catch(() => {});
  }
};
await Promise.all(Array.from({ length: 8 }, trabalhar));
console.log(`${paginas.size} páginas visitadas; ${ok} fotos no cache, ${falha} sem foto na fonte.`);
