// Aba Contador (11/12/2026): o Meu Contador do PC dentro da plataforma, ligado pela nuvem particular (agencia-dados).
// O PC manda contador/resumo.json (prazos, CNPJs, notas fiscais). Aqui você vê de qualquer aparelho e marca
// "Já fiz", "Desfazer", "Novo lembrete" e "CNPJ conferido": vira um pedido em contador/pedidos.json, que o robô
// do PC aplica no Meu Contador em até ~2 minutos (com o PC ligado; desligado, aplica quando ligar).
(function () {
  const P = window.AGP; if (!P) return;
  const { $, $$, esc, toast } = P;
  const conf = () => { try { return JSON.parse(localStorage.getItem("ag_github")); } catch (e) { return null; } };
  const url = (c, cam) => "https://api.github.com/repos/" + c.dono + "/" + c.dados + "/contents/" + cam;
  const cab = (c, accept) => ({ Authorization: "Bearer " + c.chave, Accept: accept || "application/vnd.github+json", "Content-Type": "application/json" });
  const b64 = t => { const by = new TextEncoder().encode(t); let s = ""; for (let i = 0; i < by.length; i += 0x8000) s += String.fromCharCode.apply(null, by.subarray(i, i + 0x8000)); return btoa(s); };
  const deB64 = t => new TextDecoder().decode(Uint8Array.from(atob(t.replace(/\n/g, "")), ch => ch.charCodeAt(0)));
  const ler = k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
  const CACHE = "ag_contador_resumo", PEND = "ag_contador_pendentes";
  let R = ler(CACHE), pend = ler(PEND) || [], filtro = "fazer";
  const hojeISO = () => P.hoje();
  const dias = d => Math.round((new Date(d + "T12:00:00") - new Date(hojeISO() + "T12:00:00")) / 864e5);
  const dataBR = d => d ? d.split("-").reverse().join("/") : "";

  // ---------- tela e botão do menu
  const sec = document.createElement("section");
  sec.dataset.tela = "contador"; sec.hidden = true;
  sec.innerHTML = '<header class="th"><h1>Contador</h1><div class="th-acoes"><button class="btn claro" id="ct-atualizar">Atualizar</button></div></header>' +
    '<p class="sub">O Meu Contador do PC: impostos, parcelas, CNPJs e notas fiscais das empresas. O que você marcar aqui vai para o PC sozinho, e o que mudar no PC aparece aqui.</p>' +
    '<div id="ct-info" class="ct-info"></div><div id="ct-empresas" class="ct-emps"></div>' +
    '<div class="ag-filtros ct-filtros"><button class="ativo" data-ctf="fazer">A fazer</button><button data-ctf="feitos">Já feitos</button><button data-ctf="notas">Notas fiscais</button></div>' +
    '<div id="ct-lista"></div>' +
    '<details class="bloco ct-novo"><summary><b>+ Novo lembrete</b></summary><form id="ct-form">' +
    '<label>Para quem<select id="ct-emp"></select></label><label>Data<input id="ct-data" type="date" required></label>' +
    '<label>O que fazer<input id="ct-tit" required placeholder="Ex.: pagar o DAS de dezembro"></label><label>Valor (se tiver)<input id="ct-val" placeholder="R$ 0,00"></label>' +
    '<label>Como fazer / observação<input id="ct-como"></label><button class="btn" type="submit">Salvar lembrete</button></form></details>';
  $("main").appendChild(sec);

  const btn = document.createElement("button");
  btn.dataset.aba = "contador"; btn.innerHTML = '<span>📒 Contador</span> <b class="ct-badge" id="ct-badge" hidden></b>';
  ($('#menu button[data-aba="faturas"]') || $('#menu button[data-aba="pedidos"]')).after(btn);
  btn.onclick = () => {
    $$("#menu button").forEach(x => x.classList.toggle("ativo", x === btn));
    $$("[data-tela]").forEach(s => s.hidden = s.dataset.tela !== "contador");
    carregar();
  };

  // ---------- nuvem
  async function carregar() {
    desenhar();
    const c = conf();
    if (!c) return info("Para ver o contador, ligue a nuvem em Ajustes (a mesma chave dos dados).", "erro");
    if (!navigator.onLine) return info("Sem internet: mostrando a última cópia guardada neste aparelho.", "aviso");
    info("Buscando do PC…");
    try {
      const r = await fetch(url(c, "contador/resumo.json"), { headers: cab(c, "application/vnd.github.raw"), cache: "no-store" });
      if (r.status === 404) return info("O robô do PC ainda não mandou o contador. Ele manda sozinho quando o PC estiver ligado.", "aviso");
      if (!r.ok) throw new Error("GitHub respondeu " + r.status);
      R = await r.json(); localStorage.setItem(CACHE, JSON.stringify(R));
      // pedido já aplicado no PC sai da lista de "aguardando"
      pend = pend.filter(p => new Date(p.em) > new Date(R.em) || !aplicado(p));
      localStorage.setItem(PEND, JSON.stringify(pend));
    } catch (e) { info("Não deu para buscar agora (" + e.message + "). Mostrando a última cópia.", "erro"); }
    desenhar();
  }
  function aplicado(p) {
    if (!R) return false;
    if (p.tipo === "feito" || p.tipo === "desfazer") { const i = R.itens.find(x => x.chave === p.chave); return !i || i.feito === (p.tipo === "feito"); }
    if (p.tipo === "novo") return R.itens.some(x => x.titulo === p.titulo && x.data === p.data);
    if (p.tipo === "cnpj") return R.empresas.some(e => e.cnpj === p.cnpj && (e.situacao || "").toUpperCase().startsWith(p.situacao));
    return true;
  }

  async function pedir(p) {
    const c = conf(); if (!c) return toast("Ligue a nuvem em Ajustes primeiro.");
    if (!navigator.onLine) return toast("Sem internet agora. Tente de novo quando voltar.");
    p.id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6); p.em = new Date().toISOString();
    pend.push(p); localStorage.setItem(PEND, JSON.stringify(pend)); desenhar();
    for (let tent = 0; tent < 3; tent++) {
      try {
        const r = await fetch(url(c, "contador/pedidos.json"), { headers: cab(c), cache: "no-store" });
        let lista = { pedidos: [] }, sha;
        if (r.ok) { const j = await r.json(); sha = j.sha; lista = JSON.parse(deB64(j.content)); }
        else if (r.status !== 404) throw new Error("GitHub respondeu " + r.status);
        const limite = Date.now() - 90 * 864e5; // o PC guarda o que já aplicou; aqui só os últimos 90 dias
        lista.pedidos = (lista.pedidos || []).filter(x => new Date(x.em || 0) > limite).concat([p]);
        const w = await fetch(url(c, "contador/pedidos.json"), { method: "PUT", headers: cab(c), body: JSON.stringify({ message: "Contador: " + p.tipo + " pelo painel", content: b64(JSON.stringify(lista, null, 1)), sha }) });
        if (w.status === 409 || w.status === 422) continue; // alguém gravou junto: tenta de novo
        if (!w.ok) throw new Error("GitHub respondeu " + w.status);
        return toast("✔ Enviado. O PC aplica em até 2 minutos.");
      } catch (e) { if (tent === 2) { pend = pend.filter(x => x !== p); localStorage.setItem(PEND, JSON.stringify(pend)); desenhar(); return toast("Não enviou: " + e.message); } }
    }
  }

  // ---------- desenho
  function info(t, tipo) { $("#ct-info").className = "ct-info " + (tipo || ""); $("#ct-info").textContent = t; }
  const pendente = chave => pend.find(p => p.chave === chave && (p.tipo === "feito" || p.tipo === "desfazer"));
  function estadoItem(i) {
    const pd = pendente(i.chave);
    return pd ? pd.tipo === "feito" : i.feito;
  }
  function desenhar() {
    if (!R) { $("#ct-lista").innerHTML = ""; $("#ct-empresas").innerHTML = ""; return; }
    const em = new Date(R.em), horas = (Date.now() - em) / 36e5;
    if (!$("#ct-info").classList.contains("erro")) info("Atualizado pelo PC em " + em.toLocaleString("pt-BR").slice(0, 17) + "." +
      (horas > 6 ? " O PC parece desligado: o que você marcar aqui será aplicado quando ele ligar." : ""), horas > 6 ? "aviso" : "ok");

    $("#ct-empresas").innerHTML = R.empresas.filter(e => e.cnpj).map(e => {
      const ativa = /^ATIVA/i.test(e.situacao || "");
      return '<div class="ct-emp"><b>' + esc(e.nome) + "</b><small>CNPJ " + esc(e.cnpj) + '</small><span class="ct-sit ' + (ativa ? "ok" : "ruim") + '">' + esc(e.situacao || "?") + "</span>" +
        (ativa && !/bases públicas/.test(e.situacao) ? "" : '<button class="btn claro ct-receita" data-cnpj="' + esc(e.cnpj) + '">Conferir na Receita</button>') + "</div>";
    }).join("");

    const atras = R.itens.filter(i => !estadoItem(i) && dias(i.data) < 0).length;
    const badge = $("#ct-badge"); badge.hidden = !atras; badge.textContent = atras;

    if (filtro === "notas") {
      $("#ct-lista").innerHTML = R.notas.length ? '<div class="tabela-wrap"><table><thead><tr><th>Cliente</th><th>Fatura</th><th>Valor</th><th>Situação</th></tr></thead><tbody>' +
        R.notas.map(n => "<tr><td>" + esc(n.cliente) + "</td><td>" + esc(n.fatura) + "</td><td>" + (Number(n.valor) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" }) + "</td><td>" + esc(n.situacao) + (n.numero ? " · nº " + esc(n.numero) : "") + (n.msg ? "<br><small>" + esc(n.msg) + "</small>" : "") + "</td></tr>").join("") +
        "</tbody></table></div>" : '<p class="vazio">Nenhuma nota fiscal na fila do robô.</p>';
      return;
    }
    const lista = R.itens.filter(i => filtro === "feitos" ? estadoItem(i) : !estadoItem(i)).sort((a, b) => filtro === "feitos" ? b.data.localeCompare(a.data) : a.data.localeCompare(b.data));
    const novos = filtro === "fazer" ? pend.filter(p => p.tipo === "novo" && !aplicado(p)) : [];
    $("#ct-lista").innerHTML = (lista.length || novos.length) ? novos.map(p => '<div class="ct-item espera"><div class="ct-data">' + dataBR(p.data) + '</div><div class="ct-txt"><b>' + esc(p.titulo) + "</b><small>aguardando o PC…</small></div></div>").join("") +
      lista.map(i => {
        const d = dias(i.data), pd = pendente(i.chave);
        const cls = i.feito && !pd ? "feito" : d < 0 ? "atraso" : d <= 7 ? "perto" : "";
        const quando = filtro === "feitos" ? "" : d < 0 ? "atrasado há " + -d + " dia(s)" : d === 0 ? "hoje" : d === 1 ? "amanhã" : "em " + d + " dias";
        return '<div class="ct-item ' + cls + '"><div class="ct-data">' + dataBR(i.data) + "<small>" + quando + '</small></div><div class="ct-txt"><small>' + esc(i.empresaNome) + "</small><b>" + esc(i.titulo) + "</b>" +
          (i.valor ? '<span class="ct-val">' + esc(i.valor) + "</span>" : "") + (i.como ? "<details><summary>Como fazer</summary>" + esc(i.como) + "</details>" : "") +
          (pd ? "<small>aguardando o PC…</small>" : "") + '</div><div class="ct-acoes">' +
          (i.link ? '<a class="btn claro" href="' + esc(i.link) + '" target="_blank" rel="noopener">Abrir site</a>' : "") +
          (pd ? "" : estadoItem(i) ? '<button class="btn claro" data-ct="desfazer" data-k="' + esc(i.chave) + '">Desfazer</button>' : '<button class="btn" data-ct="feito" data-k="' + esc(i.chave) + '">✔ Já fiz</button>') +
          "</div></div>";
      }).join("") : '<p class="vazio">' + (filtro === "feitos" ? "Nada marcado como feito nos últimos 30 dias." : "Nada para fazer nos próximos 60 dias. Tudo em dia!") + "</p>";

    $("#ct-emp").innerHTML = R.empresas.map(e => '<option value="' + esc(e.id) + '">' + esc(e.nome) + "</option>").join("") + '<option value="pessoal">Pessoal (CPF)</option>';
  }

  // ---------- ações
  sec.addEventListener("click", ev => {
    const f = ev.target.closest("[data-ctf]");
    if (f) { filtro = f.dataset.ctf; $$("[data-ctf]", sec).forEach(b => b.classList.toggle("ativo", b === f)); return desenhar(); }
    const a = ev.target.closest("[data-ct]");
    if (a) {
      const i = R.itens.find(x => x.chave === a.dataset.k); if (!i) return;
      if (a.dataset.ct === "feito" && !confirm("Marcar como feito?\n\n" + i.titulo)) return;
      return pedir({ tipo: a.dataset.ct, chave: i.chave, titulo: i.titulo });
    }
    const rc = ev.target.closest(".ct-receita");
    if (rc) {
      const cnpj = rc.dataset.cnpj;
      window.open("https://solucoes.receita.fazenda.gov.br/Servicos/cnpjreva/Cnpjreva_Solicitacao.asp?cnpj=" + cnpj.replace(/\D/g, ""), "_blank", "noopener");
      setTimeout(() => { if (confirm("No site oficial da Receita, o CNPJ " + cnpj + " aparece como ATIVA?\n\nOK = sim, está ATIVA")) pedir({ tipo: "cnpj", cnpj, situacao: "ATIVA", titulo: "CNPJ " + cnpj + " ATIVA" }); }, 800);
    }
    if (ev.target.id === "ct-atualizar") carregar();
  });
  sec.addEventListener("submit", ev => {
    if (ev.target.id !== "ct-form") return;
    ev.preventDefault();
    pedir({ tipo: "novo", empresa: $("#ct-emp").value, data: $("#ct-data").value, titulo: $("#ct-tit").value.trim(), valor: $("#ct-val").value.trim(), como: $("#ct-como").value.trim() });
    ev.target.reset(); ev.target.closest("details").open = false;
  });
  $("#ct-atualizar").onclick = carregar;
  setInterval(() => { if (!sec.hidden && navigator.onLine) carregar(); }, 60000);
  if (R) desenhar();

  const css = document.createElement("style");
  css.textContent = ".ct-info{padding:10px 14px;border-radius:12px;background:#2f6bff12;color:#1d3a8a;margin:0 0 12px;font-size:.92em}.ct-info.aviso{background:#f59e0b1c;color:#8a5300}.ct-info.erro{background:#dc262614;color:#a11d1d}" +
    ".ct-emps{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:10px;margin-bottom:14px}.ct-emp{border:1px solid #0001;border-radius:14px;padding:12px 14px;display:flex;flex-direction:column;gap:4px;align-items:flex-start}" +
    ".ct-emp small{color:#667}.ct-sit{font-weight:700;font-size:.9em}.ct-sit.ok{color:#15803d}.ct-sit.ruim{color:#b91c1c}.ct-emp .btn{margin-top:6px;padding:6px 12px;font-size:.85em}" +
    ".ct-filtros{margin-bottom:10px}.ct-item{display:flex;gap:14px;align-items:flex-start;border:1px solid #0001;border-left:5px solid #2f6bff;border-radius:14px;padding:12px 14px;margin-bottom:8px;background:#fff}" +
    ".ct-item.atraso{border-left-color:#dc2626;background:#fef2f2}.ct-item.perto{border-left-color:#f59e0b;background:#fffbeb}.ct-item.feito{border-left-color:#9ca3af;opacity:.7}.ct-item.espera{border-left-color:#9ca3af;border-style:dashed}" +
    ".ct-data{min-width:92px;font-weight:700}.ct-data small{display:block;font-weight:500;color:#667;font-size:.8em}.ct-txt{flex:1;display:flex;flex-direction:column;gap:3px}.ct-txt small{color:#667}" +
    ".ct-val{color:#15803d;font-weight:700}.ct-txt details{font-size:.9em;color:#334}.ct-txt summary{cursor:pointer;color:#2f6bff}.ct-acoes{display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end}" +
    ".ct-badge{background:#dc2626;color:#fff;border-radius:99px;padding:0 7px;font-size:.75em;margin-left:4px}.ct-novo{margin-top:14px}.ct-novo form{display:grid;gap:10px;margin-top:10px}.ct-novo label{display:flex;flex-direction:column;gap:4px}" +
    "@media(max-width:640px){.ct-item{flex-direction:column}.ct-acoes{justify-content:flex-start}}";
  document.head.appendChild(css);
})();
