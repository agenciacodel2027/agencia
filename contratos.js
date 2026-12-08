// Aba Contratos: separa os pedidos que ainda precisam de contrato e os contratos já gerados,
// com a etapa de cada um (gerado, assinado por mim, assinado pelos dois).
(function () {
  const P = window.AGP, F = window.AGF; if (!P || !F || !F.editorContrato) return;
  const { $, $$, esc, hoje, dataBR, toast } = P;
  const brl = v => (Number(v) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  const ETAPAS = [["gerado", "Gerado, falta assinar"], ["eu", "Assinado por mim"], ["cliente", "Assinado pelos dois"]];
  const ROT = Object.fromEntries(ETAPAS);
  const pedidos = () => (P.D.pedidos || []).filter(p => p.status !== "cancelado");
  const aGerar = () => pedidos().filter(p => !p.contratoHtml && p.status !== "orcamento");
  const gerados = () => pedidos().filter(p => p.contratoHtml).sort((a, b) => (b.contratoEm || b.data || "").localeCompare(a.contratoEm || a.data || ""));
  const etapa = p => p.contratoEtapa || "gerado";
  const nome = p => { const c = P.cli(p.clienteId) || {}; return c.empresa || c.nome || "Cliente"; };

  const sec = document.createElement("section");
  sec.dataset.tela = "contratos"; sec.hidden = true;
  sec.innerHTML = '<header class="th"><h1>Contratos</h1></header>' +
    '<p class="sub">Aqui ficam os contratos que faltam gerar e os que já saíram. Gere, assine pelo gov.br e marque quando o cliente devolver assinado.</p>' +
    '<div class="kpis" id="ctr-kpis"></div>' +
    '<div class="bloco ctr-destaque"><h2>Contratos a serem gerados</h2><div id="ctr-gerar"></div></div>' +
    '<div class="bloco"><h2>Contratos já gerados</h2><div id="ctr-gerados"></div></div>';
  $("main").appendChild(sec);

  const btn = document.createElement("button");
  btn.dataset.aba = "contratos"; btn.className = "menu-destaque"; btn.innerHTML = "<span>📄 Contratos</span>";
  $('#menu button[data-aba="pedidos"]').after(btn);
  btn.onclick = () => {
    $$("#menu button").forEach(x => x.classList.toggle("ativo", x === btn));
    $$("[data-tela]").forEach(s => s.hidden = s.dataset.tela !== "contratos");
    desenhar();
  };

  function selo() {
    const n = aGerar().length + gerados().filter(p => etapa(p) !== "cliente").length;
    let s = $(".selo-n", btn);
    if (!n) { if (s) s.remove(); return; }
    if (!s) { s = document.createElement("span"); btn.appendChild(s); }
    s.className = "selo-n alerta"; s.textContent = n; s.title = "Contratos pendentes";
  }

  function cartao(p, gerado) {
    const tot = F.totalPedido(p), et = etapa(p);
    return '<div class="ctr-item' + (gerado ? " et-" + et : "") + '" data-p="' + esc(p.id) + '">' +
      '<div class="ctr-info"><b>' + esc(nome(p)) + "</b><small>Pedido " + esc(p.numero) + " · " + brl(tot) + (gerado ? " · gerado em " + dataBR(p.contratoEm || p.data) : " · " + dataBR(p.data)) + (p.contratoEnviado ? " · mandado por " + esc(p.contratoEnviado.via) + " em " + dataBR(p.contratoEnviado.em) : "") + "</small>" +
      (gerado ? '<span class="ctr-etapa">' + esc(ROT[et]) + "</span>" : '<span class="ctr-etapa falta">Sem contrato</span>') + "</div>" +
      '<div class="ctr-acoes">' + (gerado
        ? (et === "gerado" ? '<button class="btn mini gov" data-a="gov">Assinar no gov.br</button>' : "") +
          (et !== "cliente" ? '<button class="btn mini' + (et === "eu" ? " gov" : " claro") + '" data-a="enviar">Mandar ao cliente' + (p.contratoEnviado ? " de novo" : "") + "</button>" : "") +
          (et !== "gerado" ? '<button class="btn claro mini" data-a="gov">Assinar de novo</button>' : "") + '<button class="btn claro mini" data-a="abrir">Abrir</button><button class="btn claro mini" data-a="rel">Pagamentos</button>' +
          '<select data-a="etapa" title="Etapa do contrato">' + ETAPAS.map(([k, n]) => '<option value="' + k + '"' + (k === et ? " selected" : "") + ">" + n + "</option>").join("") + "</select>"
        : '<button class="btn mini" data-a="gerar">Gerar contrato</button><button class="btn claro mini" data-a="pedido">Ver pedido</button>') + "</div></div>";
  }

  function desenhar() {
    const g = aGerar(), d = gerados();
    $("#ctr-kpis").innerHTML =
      '<div class="kpi' + (g.length ? " alerta" : "") + '"><b>' + g.length + "</b><span>a gerar</span></div>" +
      '<div class="kpi"><b>' + d.filter(p => etapa(p) === "gerado").length + "</b><span>falta eu assinar</span></div>" +
      '<div class="kpi"><b>' + d.filter(p => etapa(p) === "eu").length + "</b><span>esperando o cliente</span></div>" +
      '<div class="kpi"><b>' + d.filter(p => etapa(p) === "cliente").length + "</b><span>assinados pelos dois</span></div>";
    $("#ctr-gerar").innerHTML = g.length ? g.map(p => cartao(p, false)).join("") : '<p class="sub">Nenhum contrato para gerar. Todo pedido aprovado já tem o seu.</p>';
    $("#ctr-gerados").innerHTML = d.length ? d.map(p => cartao(p, true)).join("") : '<p class="sub">Nenhum contrato gerado ainda.</p>';
    selo();
  }

  const achar = el => (P.D.pedidos || []).find(x => x.id === el.closest("[data-p]").dataset.p);
  sec.addEventListener("click", ev => {
    const b = ev.target.closest("button[data-a]"); if (!b) return;
    const p = achar(b); if (!p) return;
    const a = b.dataset.a;
    if (a === "gerar") return F.escolherContrato(p);
    if (a === "pedido") return F.editarPedido(p);
    if (a === "abrir") return F.editorContrato(p);
    if (a === "gov") return F.editorContrato(p, true);
    if (a === "rel") return F.imprimirRelacao(p);
    if (a === "enviar") return enviar(p);
  });

  // Mandar o contrato ao cliente: WhatsApp, e-mail ou impresso para assinar à mão (quem não tem nenhum dos dois)
  const ROBO = "http://127.0.0.1:8830";
  function enviar(p) {
    const c = P.cli(p.clienteId) || {}, e = P.D.empresa || {};
    const primeiro = (c.nome || "").split(" ")[0] || "tudo bem";
    const fone = String(c.telefone || c.whats || "").replace(/\D/g, "");
    const zap = fone ? (fone.length <= 11 ? "55" + fone : fone) : "";
    const assinadoPorMim = etapa(p) !== "gerado";
    const texto = "Olá, " + primeiro + "! Aqui é da " + (e.fantasia || "Agência") + ". Segue o contrato " + p.numero + (assinadoPorMim ? ", já assinado por nós pelo gov.br" : "") + ".\n\n" +
      "Para assinar também (é grátis e leva uns 2 minutos):\n1. Entre em assinador.iti.br com a sua conta gov.br;\n2. Envie o PDF do contrato e clique na linha CONTRATANTE para pôr a sua assinatura;\n3. Confirme o código que chega no seu celular;\n4. Baixe o arquivo assinado e me mande de volta por aqui.\n\n" +
      "Se preferir, pode imprimir, assinar à mão e me mandar a foto ou o escaneado. Qualquer dúvida, é só chamar!";
    const assunto = "Contrato " + p.numero + " · " + (e.fantasia || "Agência");
    P.abrir('<h2>Mandar o contrato ao cliente</h2><p class="sub">' + esc(c.empresa || c.nome || "") + (assinadoPorMim ? " · já assinado por você" : " · ainda sem a sua assinatura") + "</p>" +
      '<div class="env-op' + (zap ? "" : " sem") + '"><b>💬 WhatsApp</b><span>' + (zap ? esc(c.telefone || c.whats) : "Cliente sem WhatsApp cadastrado") + '</span>' + (zap ? '<a class="btn" id="env-zap" target="_blank" rel="noopener" href="https://wa.me/' + zap + "?text=" + encodeURIComponent(texto) + '">Abrir o WhatsApp com a mensagem</a>' : "") + "</div>" +
      '<div class="env-op' + (c.email ? "" : " sem") + '"><b>✉️ E-mail</b><span>' + (c.email ? esc(c.email) : "Cliente sem e-mail cadastrado") + "</span>" + (c.email ? '<a class="btn" id="env-mail" href="mailto:' + encodeURIComponent(c.email) + "?subject=" + encodeURIComponent(assunto) + "&body=" + encodeURIComponent(texto) + '">Abrir o e-mail com a mensagem</a>' : "") + "</div>" +
      '<div class="env-op"><b>🖊️ Assinatura à mão</b><span>Para quem não tem WhatsApp nem e-mail: imprime 2 vias, os dois assinam e cada um fica com uma.</span><button class="btn claro" id="env-imp">Imprimir as 2 vias</button></div>' +
      '<p class="sub">O PDF ' + (assinadoPorMim ? "assinado" : "") + ' fica na pasta do cliente (03 CONTRATO): anexe na conversa. <button class="btn claro mini" id="env-pasta">Abrir a pasta</button></p>' +
      '<details><summary>Ver a mensagem</summary><textarea rows="9" id="env-txt" readonly>' + esc(texto) + "</textarea></details>",
      g => {
        const marcar = via => { p.contratoEnviado = { via, em: hoje() }; P.salvar(); desenhar(); };
        if ($("#env-zap", g)) $("#env-zap", g).onclick = () => marcar("WhatsApp");
        if ($("#env-mail", g)) $("#env-mail", g).onclick = () => marcar("e-mail");
        $("#env-imp", g).onclick = () => { marcar("impresso"); P.fechar(); F.editorContrato(p); setTimeout(() => { const b = $("#ct-pdf"); if (b) b.click(); }, 400); };
        $("#env-pasta", g).onclick = () => fetch(ROBO + "/mostrar?cliente=" + encodeURIComponent(c.empresa || c.nome || "") + "&arquivo=" + encodeURIComponent(p.contratoArquivo || ""))
          .then(r => r.json()).then(j => toast(j.ok ? "Abri a pasta do cliente no computador." : "Não achei a pasta.")).catch(() => toast("A pasta só abre no computador da agência, com o robô ligado."));
      });
  }
  sec.addEventListener("change", ev => {
    const s = ev.target.closest("select[data-a=etapa]"); if (!s) return;
    const p = achar(s); if (!p) return;
    p.contratoEtapa = s.value; if (s.value === "cliente") p.contratoAssinado = hoje();
    P.salvar(); desenhar(); toast("Contrato: " + ROT[s.value] + ".");
  });

  // Vigia o PDF assinado: quando o "…_assinado.pdf" baixado do gov.br chega na pasta do cliente,
  // marca "Assinado por mim" e já abre o envio para o cliente (só no computador da agência, com o robô ligado).
  function conferirAssinado(p, abrirEnvio) {
    const c = P.cli(p.clienteId) || {};
    return fetch(ROBO + "/assinado?cliente=" + encodeURIComponent(c.empresa || c.nome || "")).then(r => r.json()).then(j => {
      if (!j.ok || etapa(p) !== "gerado" || (j.em || "") < (p.contratoEm || p.data || "")) return false;
      p.contratoEtapa = "eu"; p.contratoAssinadoEu = j.em; p.contratoArquivo = j.arquivo; P.salvar();
      toast("Contrato de " + nome(p) + " assinado por você. Agora é mandar ao cliente.");
      if (!sec.hidden) desenhar(); else selo();
      if (abrirEnvio) enviar(p);
      return true;
    }).catch(() => false);
  }
  function vigiar(p) {
    const fim = Date.now() + 30 * 60 * 1000;
    const volta = () => conferirAssinado(p, true).then(ok => { if (!ok && Date.now() < fim) setTimeout(volta, 4000); });
    volta();
  }
  let conferido = false;
  function conferirTodos() { if (conferido) return; conferido = true; gerados().filter(p => etapa(p) === "gerado").forEach(p => conferirAssinado(p, false)); }
  btn.addEventListener("click", conferirTodos);

  window.AGCtr = { desenhar: () => { if (!sec.hidden) desenhar(); else selo(); }, vigiar, enviar };
  // Atualiza quando o contrato é gerado ou fechado em outra parte do painel
  const antes = F.desenhar;
  F.desenhar = function () { const r = antes.apply(this, arguments); if (!sec.hidden) desenhar(); else selo(); return r; };
  document.addEventListener("click", ev => { if (ev.target.closest("#ct-fechar, #ct-montar")) setTimeout(() => { if (!sec.hidden) desenhar(); else selo(); }, 60); }, true);
  desenhar();
})();
