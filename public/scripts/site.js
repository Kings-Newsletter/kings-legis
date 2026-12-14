(() => {
  const doc = document;
  const root = doc.documentElement;
  root.classList.add("js-pronto");

  const normalizar = (valor) =>
    String(valor ?? "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLocaleLowerCase("pt-BR");

  function ativarNavegacao() {
    const atual = window.location.pathname.replace(/\/$/, "") || "/";
    const dentro = (caminho) => atual === caminho || (caminho !== "/legis" && atual.startsWith(`${caminho}/`));
    doc.querySelectorAll(".site-nav a[href], .site-grade-item[href]").forEach((link) => {
      const destino = new URL(link.href, window.location.href).pathname.replace(/\/$/, "") || "/";
      const inclui = (link.dataset.inclui || "").split(" ").filter(Boolean);
      const ativo = dentro(destino) || inclui.some(dentro);
      if (ativo) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    });
    // O anel do + só acende quando a página aberta não tem atalho na própria barra.
    const gradeAtiva =
      Boolean(doc.querySelector('.site-grade-item[aria-current="page"]')) &&
      !doc.querySelector('.site-nav a[data-barra="fixa"][aria-current="page"]');
    doc.querySelector(".site-nav-mais")?.classList.toggle("tem-ativo", gradeAtiva);
  }

  // Botão + da barra de baixo (celular): abre a grade com as outras seções.
  function ativarMais() {
    const botao = doc.querySelector(".site-nav-mais");
    const grade = doc.getElementById("site-grade");
    if (!botao || !grade) return;
    let timer = 0;
    const definir = (aberta, { devolverFoco = true } = {}) => {
      window.clearTimeout(timer);
      botao.setAttribute("aria-expanded", String(aberta));
      botao.setAttribute("aria-label", aberta ? "Fechar seções" : "Mais seções");
      if (aberta) {
        grade.hidden = false;
        root.classList.add("site-grade-aberta");
        requestAnimationFrame(() => requestAnimationFrame(() => grade.classList.add("aberta")));
        grade.querySelector('.site-grade-item[aria-current="page"], .site-grade-item')?.focus({ preventScroll: true });
      } else if (!grade.hidden) {
        grade.classList.remove("aberta");
        root.classList.remove("site-grade-aberta");
        const reduzir = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        timer = window.setTimeout(() => { grade.hidden = true; }, reduzir ? 0 : 240);
        if (devolverFoco) botao.focus();
      }
    };
    botao.addEventListener("click", () => definir(botao.getAttribute("aria-expanded") !== "true"));
    grade.addEventListener("click", (evento) => {
      if (evento.target === grade) definir(false);
      else if (evento.target instanceof Element && evento.target.closest("a")) definir(false, { devolverFoco: false });
    });
    doc.addEventListener("keydown", (evento) => {
      if (evento.key === "Escape" && botao.getAttribute("aria-expanded") === "true") definir(false);
    });
    // Voltando ao tamanho de computador, a grade some.
    window.matchMedia("(min-width: 761px)").addEventListener("change", (m) => { if (m.matches) definir(false, { devolverFoco: false }); });
    window.addEventListener("pageshow", () => definir(false, { devolverFoco: false }));
  }

  function animarEntrada() {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const alvos = doc.querySelectorAll(".home > *, .pagina > *, .legis-question, .legis-impact-callout");
    if (!("IntersectionObserver" in window)) {
      alvos.forEach((alvo) => alvo.classList.add("js-revelado"));
      return;
    }
    const observador = new IntersectionObserver(
      (entradas) => {
        entradas.forEach((entrada) => {
          if (!entrada.isIntersecting) return;
          entrada.target.classList.add("js-revelado");
          observador.unobserve(entrada.target);
        });
      },
      // threshold 0: um bloco mais alto que a tela (ex.: painel com 100+ proposições)
      // nunca chegava a 8% visível e ficava invisível para sempre.
      { threshold: 0, rootMargin: "0px 0px -24px 0px" },
    );
    alvos.forEach((alvo, indice) => {
      alvo.classList.add("js-entrada");
      alvo.style.setProperty("--ordem-entrada", String(Math.min(indice, 8)));
      observador.observe(alvo);
    });
  }

  function ativarAbas() {
    const abas = [...doc.querySelectorAll('[role="tablist"] [role="tab"]')].filter((aba) => !naIlha(aba));
    if (!abas.length) return;
    const escolher = (aba, atualizarHash = true) => {
      const painelId = aba.getAttribute("aria-controls");
      if (!painelId) return;
      abas.forEach((item) => {
        const ativo = item === aba;
        item.setAttribute("aria-selected", String(ativo));
        item.tabIndex = ativo ? 0 : -1;
      });
      abas.forEach((item) => {
        const id = item.getAttribute("aria-controls");
        const painel = id && doc.getElementById(id);
        if (painel) painel.hidden = id !== painelId;
      });
      if (atualizarHash) history.replaceState(null, "", `#${encodeURIComponent(aba.id.replace(/^aba-/, ""))}`);
    };
    abas.forEach((aba) => {
      aba.addEventListener("click", () => escolher(aba));
      aba.addEventListener("keydown", (evento) => {
        const indice = abas.indexOf(aba);
        const proximo = evento.key === "ArrowRight" ? (indice + 1) % abas.length : evento.key === "ArrowLeft" ? (indice - 1 + abas.length) % abas.length : -1;
        if (proximo < 0) return;
        evento.preventDefault();
        abas[proximo].focus();
        escolher(abas[proximo]);
      });
    });
    // O #hash pode ser uma aba (#historico) ou uma seção dentro de uma aba (#contas).
    const abaDoHash = () => {
      const hash = decodeURIComponent(location.hash.slice(1));
      if (!hash) return null;
      const direta = abas.find((aba) => aba.id === `aba-${hash}`);
      if (direta) return { aba: direta, alvo: null };
      const alvo = doc.getElementById(hash);
      const painel = alvo?.closest('[role="tabpanel"]');
      const aba = painel && abas.find((item) => item.getAttribute("aria-controls") === painel.id);
      return aba ? { aba, alvo } : null;
    };
    const irParaHash = () => {
      const destino = abaDoHash();
      if (!destino) return false;
      escolher(destino.aba, false);
      if (destino.alvo) requestAnimationFrame(() => destino.alvo.scrollIntoView({ block: "start" }));
      return true;
    };
    if (!irParaHash()) {
      const inicial = abas.find((aba) => aba.getAttribute("aria-selected") === "true") || abas[0];
      if (inicial) escolher(inicial, false);
    }
    window.addEventListener("hashchange", irParaHash);
  }

  // Elementos dentro de <kl-island> são do React (hidratados pelo bundle de ilhas).
  const naIlha = (elemento) => Boolean(elemento?.closest("kl-island"));

  function ativarAgenda() {
    // Dentro de <kl-island> a troca é do React, sem recarregar a página.
    const botoes = [...doc.querySelectorAll("[data-agenda-casa]")].filter((botao) => !naIlha(botao));
    if (!botoes.length) return;
    botoes.forEach((botao) => {
      botao.addEventListener("click", () => {
        const casa = botao.dataset.agendaCasa;
        const url = new URL(window.location.href);
        if (casa === "senado") url.searchParams.set("casa", "senado");
        else url.searchParams.delete("casa");
        window.location.assign(url);
      });
    });
  }


  function ativarDiretorio() {
    const busca = doc.querySelector(".representantes-filtros input[type=search]");
    const lista = doc.querySelector(".representantes-lista");
    if (!busca || !lista || naIlha(lista)) return;
    let limite = 120;
    const botaoMais = doc.querySelector("[data-representantes-mais]");
    const filtrar = () => {
      const termo = normalizar(busca.value.trim());
      const uf = doc.querySelector('.representantes-filtros select[name="estado"]')?.value || "todos";
      const cargo = doc.querySelector('.representantes-filtros select[name="cargo"]')?.value || "todos";
      let visiveis = 0;
      lista.querySelectorAll(":scope > li").forEach((item) => {
        const corresponde = (!termo || normalizar(item.textContent).includes(termo)) &&
          (uf === "todos" || item.dataset.uf === uf) &&
          (cargo === "todos" || item.dataset.cargo === cargo);
        item.hidden = !corresponde || visiveis >= limite;
        if (corresponde) visiveis++;
      });
      const contador = doc.querySelector(".diretorio-conta strong");
      const filtradas = [...lista.querySelectorAll(":scope > li")].filter((item) =>
        (!termo || normalizar(item.textContent).includes(termo)) &&
        (uf === "todos" || item.dataset.uf === uf) &&
        (cargo === "todos" || item.dataset.cargo === cargo),
      ).length;
      if (contador) contador.textContent = filtradas.toLocaleString("pt-BR");
      if (botaoMais) {
        botaoMais.parentElement.hidden = filtradas <= limite;
        botaoMais.textContent = `Mostrar mais (${Math.max(0, filtradas - limite).toLocaleString("pt-BR")} restantes)`;
      }
    };
    busca.addEventListener("input", filtrar);
    doc.querySelectorAll(".representantes-filtros select").forEach((select) => select.addEventListener("change", filtrar));
    botaoMais?.addEventListener("click", () => { limite += 240; filtrar(); });
    filtrar();
  }

  function ativarFormularios() {
    doc.querySelectorAll("form[data-auto-submit]").forEach((form) => {
      if (naIlha(form)) return; // o React filtra no lugar, sem enviar o formulário
      form.querySelectorAll("select").forEach((select) => {
        select.addEventListener("change", () => form.requestSubmit());
      });
      const busca = form.querySelector('input[name="busca"]');
      if (!busca) return;
      let temporizador;
      busca.addEventListener("input", () => {
        window.clearTimeout(temporizador);
        temporizador = window.setTimeout(() => form.requestSubmit(), 350);
      });
      busca.addEventListener("keydown", (evento) => {
        if (evento.key === "Enter") {
          window.clearTimeout(temporizador);
          form.requestSubmit();
        }
      });
    });
  }

  function abrirPessoa(pessoa, origem) {
    if (!pessoa || !pessoa.nome) return;
    doc.querySelector(".popup-fundo[data-js-popup] .popup-fechar")?.click();
    const fonte = String(pessoa.id || "").split("-")[0];
    const listas = {
      camara: ["Gastos da cota parlamentar, nota por nota", "Votações e presença no Plenário", "Projetos de autoria"],
      senado: ["Gastos da cota parlamentar (CEAPS)", "Votações e presença no Plenário", "Projetos de autoria"],
      tse: ["Bens declarados ao TSE", "Limites de gastos da campanha", "Outras eleições disputadas"],
    };
    const fundo = doc.createElement("div");
    fundo.className = "popup-fundo";
    fundo.dataset.jsPopup = "";
    fundo.innerHTML = `<section class="popup-politico" role="dialog" aria-modal="true" aria-labelledby="popup-js-nome" style="--partido:${/^[#(),.%\w-]+$/.test(pessoa.cor || "") ? pessoa.cor : "#34a89a"}"><button type="button" class="popup-fechar" aria-label="Fechar">×</button><div class="popup-topo"><img alt="" width="96" height="96"><div><p class="popup-cargo"></p><h2 id="popup-js-nome"></h2><p class="popup-partido"><i aria-hidden="true"></i><strong></strong><span></span></p><p class="popup-campo"></p></div></div><div class="popup-ficha"><p>Na página completa:</p><ul></ul></div><div class="popup-acoes"><a class="btn btn-primario"></a><a class="popup-oficial" target="_blank" rel="noopener noreferrer">Página oficial</a></div></section>`;
    const texto = (seletor, valor) => { const el = fundo.querySelector(seletor); if (el) el.textContent = valor || ""; };
    const imagem = fundo.querySelector(".popup-topo img");
    if (imagem && pessoa.foto) imagem.src = pessoa.foto;
    texto(".popup-cargo", [pessoa.detalhe || pessoa.cargo, pessoa.uf && pessoa.uf !== "BR" ? pessoa.uf : ""].filter(Boolean).join(" · "));
    texto("#popup-js-nome", pessoa.nome);
    texto(".popup-partido strong", pessoa.partido);
    texto(".popup-partido span", pessoa.partido || "");
    texto(".popup-campo", pessoa.campo || "");
    const ul = fundo.querySelector(".popup-ficha ul");
    (listas[fonte] || listas.tse).forEach((item) => { const li = doc.createElement("li"); li.textContent = item; ul.append(li); });
    const perfil = pessoa.perfil || (pessoa.id ? `/legis/politico/${encodeURIComponent(pessoa.id)}` : "#");
    const acao = fundo.querySelector(".popup-acoes .btn");
    acao.href = perfil;
    acao.textContent = "Ver página completa →";
    const oficial = fundo.querySelector(".popup-oficial");
    if (pessoa.url) oficial.href = pessoa.url;
    else oficial.remove();
    const fecharEsc = (evento) => {
      if (evento.key !== "Escape") return;
      fechar();
    };
    const fechar = () => {
      fundo.remove();
      doc.body.style.overflow = "";
      window.removeEventListener("keydown", fecharEsc, true);
      origem?.focus?.();
    };
    fundo.addEventListener("click", (evento) => { if (evento.target === fundo) fechar(); });
    fundo.querySelector(".popup-fechar").addEventListener("click", fechar);
    acao.addEventListener("click", fechar);
    doc.body.append(fundo);
    fundo.querySelector(".popup-fechar").focus();
    doc.body.style.overflow = "hidden";
    window.addEventListener("keydown", fecharEsc, true);
  }

  function ativarPessoas() {
    doc.addEventListener("click", (evento) => {
      const alvo = evento.target instanceof Element ? evento.target.closest("[data-pessoa]") : null;
      if (!alvo || naIlha(alvo)) return;
      try { abrirPessoa(JSON.parse(alvo.getAttribute("data-pessoa")), alvo); }
      catch (erro) { console.error("Não foi possível abrir o perfil resumido.", erro); }
    });
    window.addEventListener("kings:abrir-politico", (evento) => abrirPessoa(evento.detail, doc.activeElement));
  }

  function ativarNavegacaoCarregando() {
    let overlay;
    // Mesma marcação de components/carregando-logo.tsx (tamanho 120). A imagem é baixada
    // já agora: durante a troca de página o navegador pode não buscar mais nada.
    const logo = "/brand/icon-kings-legis.png";
    new Image().src = logo;
    doc.addEventListener("click", (evento) => {
      if (evento.defaultPrevented || evento.button !== 0 || evento.metaKey || evento.ctrlKey || evento.shiftKey || evento.altKey) return;
      const link = evento.target instanceof Element ? evento.target.closest("a[href]") : null;
      if (!link || link.hasAttribute("download") || (link.target && link.target !== "_self")) return;
      const destino = new URL(link.href, location.href);
      if (destino.origin !== location.origin || destino.pathname === location.pathname && destino.search === location.search) return;
      overlay?.remove();
      overlay = doc.createElement("div");
      overlay.className = "carregando-global carregando-global-js";
      overlay.setAttribute("aria-busy", "true");
      overlay.innerHTML =
        '<div class="carregando-logo" role="status" aria-live="polite">' +
        '<span class="carregando-logo-marca" style="width:120px;height:50px" aria-hidden="true">' +
        '<img src="' + logo + '" alt="" width="120" height="50">' +
        '<span class="carregando-logo-brilho" style="-webkit-mask-image:url(' + logo + ');mask-image:url(' + logo + ')"></span>' +
        "</span>" +
        '<span class="carregando-logo-barra" aria-hidden="true"><span></span></span>' +
        '<span class="carregando-logo-texto">Carregando página…</span>' +
        "</div>";
      doc.body.append(overlay);
    });
    window.addEventListener("pageshow", () => overlay?.remove());
  }

  /** Botão de tema: alterna claro/escuro e guarda a escolha; sem escolha, segue o sistema. */
  function ativarTema() {
    const botao = doc.querySelector("[data-tema-botao]");
    if (!botao) return;
    const raiz = doc.documentElement;
    const sistemaEscuro = window.matchMedia("(prefers-color-scheme: dark)");
    const atual = () => raiz.dataset.tema || (sistemaEscuro.matches ? "escuro" : "claro");
    const rotular = () => {
      const escuro = atual() === "escuro";
      botao.setAttribute("aria-label", escuro ? "Mudar para o tema claro" : "Mudar para o tema escuro");
      botao.setAttribute("aria-pressed", String(escuro));
    };
    botao.addEventListener("click", () => {
      const novo = atual() === "escuro" ? "claro" : "escuro";
      raiz.dataset.tema = novo;
      try {
        localStorage.setItem("tema", novo);
      } catch {}
      rotular();
    });
    sistemaEscuro.addEventListener?.("change", rotular);
    rotular();
  }

  ativarNavegacao();
  ativarMais();
  animarEntrada();
  ativarAbas();
  ativarAgenda();
  ativarDiretorio();
  ativarFormularios();
  ativarPessoas();
  ativarNavegacaoCarregando();
  ativarTema();
})();
