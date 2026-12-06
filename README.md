# King's Legis

Portal da King's Newsletter sobre o Legislativo brasileiro. O projeto roda em Node.js, usa Express para servir as páginas e APIs, React para renderização no servidor e Vite para desenvolvimento e build.

## Desenvolvimento

Requer Node.js 20.9 ou superior.

```sh
npm install
npm run dev
```

A aplicação fica em `http://localhost:3000/legis`. Para usar dados de exemplo, defina `LEGIS_EXEMPLOS=1`. Configure `MONGODB_URI` e `MONGODB_DB` conforme `.env.example`.

## ShardCloud

Configure o projeto para instalar com `npm install`, compilar com `npm run build` e iniciar com `npm start`. O servidor escuta a porta informada pela variável `PORT` (padrão local: `3000`). Defina no ambiente as variáveis descritas em `.env.example`.

## Rotas

- As páginas existentes em `app/**/page.tsx` são renderizadas no servidor pelo adaptador Express em `src/renderer.tsx`.
- As rotas existentes em `app/**/api/**/route.ts` são expostas como endpoints JSON pelo mesmo adaptador.
- O sitemap fica em `/legis/sitemap.xml`.
