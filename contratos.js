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
      '<div class="ctr-info"><b>' + esc(nome(p)) + "</b><small>Pedido " + esc(p.numero) + " · " + brl(tot) + (gerado ? " · gerado em " + dataBR(p.contratoEm || p.data) : " · " + dataBR(p.data)) + "</small>" +
      (gerado ? '<span class="ctr-etapa">' + esc(ROT[et]) + "</span>" : '<span class="ctr-etapa falta">Sem contrato</span>') + "</div>" +
      '<div class="ctr-acoes">' + (gerado
        ? '<button class="btn mini gov" data-a="gov">Assinar no gov.br</button><button class="btn claro mini" data-a="abrir">Abrir</button><button class="btn claro mini" data-a="rel">Pagamentos</button>' +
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
  });
  sec.addEventListener("change", ev => {
    const s = ev.target.closest("select[data-a=etapa]"); if (!s) return;
    const p = achar(s); if (!p) return;
    p.contratoEtapa = s.value; if (s.value === "cliente") p.contratoAssinado = hoje();
    P.salvar(); desenhar(); toast("Contrato: " + ROT[s.value] + ".");
  });

  // Atualiza quando o contrato é gerado ou fechado em outra parte do painel
  const antes = F.desenhar;
  F.desenhar = function () { const r = antes.apply(this, arguments); if (!sec.hidden) desenhar(); else selo(); return r; };
  document.addEventListener("click", ev => { if (ev.target.closest("#ct-fechar, #ct-montar")) setTimeout(() => { if (!sec.hidden) desenhar(); else selo(); }, 60); }, true);
  desenhar();
})();
