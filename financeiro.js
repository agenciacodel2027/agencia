// Módulo financeiro da plataforma da agência: serviços, pedidos, faturas e nota fiscal (NFS-e).
// Funciona sem internet (dados no aparelho) e vai para a nuvem junto com o resto, se ela estiver ligada.
(function () {
  const P = window.AGP; if (!P) return;
  const { $, $$, esc, id, hoje, dataBR, opt, toast } = P;
  const D = () => P.D;
  const brl = v => (Number(v) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  const num = v => Number(String(v == null ? "" : v).replace(/\./g, "").replace(",", ".")) || 0;
  const somaMes = (iso, m) => { const [a, b, c] = iso.split("-").map(Number); const d = new Date(a, b - 1 + m, 1); const ult = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(Math.min(c, ult)).padStart(2, "0"); };
  const ST_PED = [["orcamento", "Orçamento"], ["aprovado", "Aprovado"], ["andamento", "Em andamento"], ["concluido", "Concluído"], ["cancelado", "Cancelado"]];
  const FORMAS = ["PIX", "Transferência", "Dinheiro", "Cartão", "Boleto"];

  // ---------- Dados ----------
  function garantir() {
    const d = D();
    d.servicos = d.servicos || [
      { id: "s1", nome: "Site com painel de controle", valor: 1500, tipo: "unico", codigo: "01.07", desc: "Desenvolvimento de site com painel de controle, domínio e publicação." },
      { id: "s2", nome: "Assessoria mensal", valor: 300, tipo: "mensal", codigo: "17.01", desc: "Assessoria mensal: site no ar, ajustes, suporte e orientação de divulgação." },
      { id: "s3", nome: "Sistema de gestão", valor: 0, tipo: "unico", codigo: "01.01", desc: "Desenvolvimento de sistema de gestão sob medida." },
      { id: "s4", nome: "Robô de automação", valor: 0, tipo: "unico", codigo: "01.01", desc: "Desenvolvimento de robô de automação." },
      { id: "s5", nome: "Atendimento com IA", valor: 0, tipo: "mensal", codigo: "01.07", desc: "Atendimento automático com IA." },
      { id: "s6", nome: "Gestão de redes sociais", valor: 0, tipo: "mensal", codigo: "17.06", desc: "Planejamento e publicação nas redes sociais." }
    ];
    d.pedidos = d.pedidos || [];
    d.faturas = d.faturas || [];
    d.empresa = Object.assign({ razao: "Marcos Antonio Pereira de Oliveira Agência Publicitária", fantasia: "Agência Coro", cnpj: "34.636.073/0001-96", endereco: "Jardim Vitória II · Coromandel - MG · CEP 38550-000", whats: "(34) 99721-1050", site: "agenciacoro.com.br", pix: "", emissor: "", municipio: "Coromandel" }, d.empresa || {});
    semearNovaKasa(d);
    return d;
  }

  // Nova Kasa: o contrato de 07/12/2026 já entra pronto (uma vez só)
  function semearNovaKasa(d) {
    if (d.semNovaKasa) return; d.semNovaKasa = 1;
    let c = d.clientes.find(x => /nova\s*kasa|dayana/i.test((x.nome || "") + " " + (x.empresa || "")));
    if (!c) { c = { id: id(), nome: "Dayana Caetano de Souza", criado: hoje() }; d.clientes.push(c); }
    Object.assign(c, { empresa: c.empresa || "Nova Kasa Imobiliária", telefone: c.telefone || "(34) 99960-5131", email: c.email || "imobiliarianokasa@gmail.com", cidade: "Coromandel", doc: c.doc || "55.729.406/0001-00", razao: c.razao || "NovaKasa Administração e Empreendimentos Imobiliários Ltda", endereco: c.endereco || "Rua Juvêncio Machado, 95, São Domingos, Coromandel - MG, CEP 38552-008" });
    const p = { id: id(), numero: "001/2026", clienteId: c.id, data: "2026-12-07", status: "aprovado", entrega: "2026-12-09", obs: "Contrato de prestação de serviços de 07/12/2026. Domínio novakasaimobiliaria.com.br (1º ano pago pela agência).",
      itens: [{ servico: "Site com painel de controle", desc: "Site, painel de controle, integração com as redes sociais e robôs de automação", qtd: 1, valor: 1500, codigo: "01.07" },
        { servico: "Assessoria mensal", desc: "Assessoria mensal por 6 meses", qtd: 6, valor: 300, codigo: "17.01" }],
      parcelas: [{ desc: "Entrada: site, painel, integração com as redes e robôs (1 de 2)", venc: "2026-12-07", valor: 1000, codigo: "01.07" },
        { desc: "Restante do site (2 de 2), na entrega", venc: "2026-12-09", valor: 500, codigo: "01.07" }] };
    for (let i = 0; i < 6; i++) p.parcelas.push({ desc: "Assessoria mensal · " + (i + 1) + " de 6", venc: somaMes("2027-01-08", i), valor: 300, codigo: "17.01" });
    d.pedidos.push(p);
    gerarFaturas(p, true);
    const f1 = d.faturas.find(f => f.pedidoId === p.id); if (f1) { f1.numero = "001/2026"; f1.emissao = "2026-12-07"; }
  }

  function proximoNumero(tipo, ano) {
    const lista = tipo === "pedido" ? D().pedidos : D().faturas;
    const n = lista.filter(x => (x.numero || "").endsWith("/" + ano)).map(x => parseInt(x.numero, 10) || 0);
    return String((n.length ? Math.max(...n) : 0) + 1).padStart(3, "0") + "/" + ano;
  }
  const situacao = f => f.paga ? "paga" : f.cancelada ? "cancelada" : f.venc < hoje() ? "vencida" : "aberta";
  const ROT = { paga: "Paga", aberta: "Em aberto", vencida: "Vencida", cancelada: "Cancelada" };
  const totalPedido = p => p.itens.reduce((s, i) => s + num(i.qtd) * num(i.valor), 0);

  function gerarFaturas(p, quieto) {
    const d = D(); let n = 0;
    p.parcelas.forEach((pc, k) => {
      if (d.faturas.some(f => f.pedidoId === p.id && f.parcela === k)) return;
      d.faturas.push({ id: id(), numero: proximoNumero("fatura", hoje().slice(0, 4)), pedidoId: p.id, parcela: k, clienteId: p.clienteId, desc: pc.desc, venc: pc.venc, valor: num(pc.valor), codigo: pc.codigo || "", emissao: hoje(), paga: "", forma: "", nf: "", nfData: "" });
      n++;
    });
    if (!quieto) toast(n ? n + " fatura(s) gerada(s)." : "As faturas deste pedido já existem.");
    return n;
  }

  // ---------- Telas ----------
  function desenhar() {
    const d = garantir();
    if (!$("#fin-kpis")) return;
    const fs = d.faturas.filter(f => !f.cancelada), mes = hoje().slice(0, 7);
    const vencidas = fs.filter(f => situacao(f) === "vencida");
    $("#fin-kpis").innerHTML = [
      [brl(fs.filter(f => !f.paga && f.venc.startsWith(mes)).reduce((s, f) => s + f.valor, 0)), "a receber este mês"],
      [brl(vencidas.reduce((s, f) => s + f.valor, 0)), vencidas.length + " vencida(s)"],
      [brl(fs.filter(f => (f.paga || "").startsWith(mes)).reduce((s, f) => s + f.valor, 0)), "recebido este mês"],
      [fs.filter(f => f.paga && !f.nf).length, "nota(s) para emitir"]
    ].map((k, i) => '<div class="kpi' + (i === 1 && vencidas.length ? " alerta" : "") + '"><b>' + k[0] + "</b><span>" + k[1] + "</span></div>").join("");
    if ($("#resumo-fin")) $("#resumo-fin").innerHTML = $("#fin-kpis").innerHTML;

    // Pedidos
    const qp = ($("#busca-ped").value || "").toLowerCase();
    const ps = d.pedidos.filter(p => !qp || (p.numero + " " + P.cli(p.clienteId).nome + " " + (P.cli(p.clienteId).empresa || "")).toLowerCase().includes(qp)).sort((a, b) => b.data.localeCompare(a.data) || b.numero.localeCompare(a.numero));
    $("#tab-ped").innerHTML = ps.length ? ps.map(p => {
      const fsP = d.faturas.filter(f => f.pedidoId === p.id && !f.cancelada), pagas = fsP.filter(f => f.paga).length;
      return '<tr data-ped="' + p.id + '"><td><b>' + esc(p.numero) + "</b><br><small>" + dataBR(p.data) + "</small></td><td><strong>" + esc(P.cli(p.clienteId).empresa || P.cli(p.clienteId).nome) + "</strong><br><small>" + esc(p.itens.map(i => i.servico).join(" + ")) + "</small></td><td>" + brl(totalPedido(p)) + '</td><td><span class="pill st-' + p.status + '">' + (ST_PED.find(s => s[0] === p.status) || [, ""])[1] + "</span></td><td>" + (fsP.length ? pagas + " de " + fsP.length + " pagas" : '<small class="vazio">sem faturas</small>') + "</td></tr>";
    }).join("") : '<tr><td colspan="5" class="vazio">Nenhum pedido ainda. Toque em "+ Novo pedido".</td></tr>';
    $$("[data-ped]").forEach(tr => tr.onclick = () => editarPedido(d.pedidos.find(p => p.id === tr.dataset.ped)));

    // Faturas
    const filtro = ($(".fat-filtros .ativo") || {}).dataset ? $(".fat-filtros .ativo").dataset.f : "pendentes";
    const qf = ($("#busca-fat").value || "").toLowerCase();
    const lista = d.faturas.filter(f => {
      const s = situacao(f);
      if (filtro === "pendentes" && !(s === "aberta" || s === "vencida")) return false;
      if (filtro === "vencidas" && s !== "vencida") return false;
      if (filtro === "pagas" && s !== "paga") return false;
      if (filtro === "notas" && !(f.paga && !f.nf)) return false;
      return !qf || (f.numero + " " + f.desc + " " + P.cli(f.clienteId).nome + " " + (P.cli(f.clienteId).empresa || "")).toLowerCase().includes(qf);
    }).sort((a, b) => a.venc.localeCompare(b.venc));
    $("#tab-fat").innerHTML = lista.length ? lista.map(f => {
      const s = situacao(f);
      return '<tr data-fat="' + f.id + '"><td><b>' + esc(f.numero) + "</b></td><td><strong>" + esc(P.cli(f.clienteId).empresa || P.cli(f.clienteId).nome) + "</strong><br><small>" + esc(f.desc) + "</small></td><td>" + dataBR(f.venc) + "</td><td>" + brl(f.valor) + '</td><td><span class="pill fs-' + s + '">' + ROT[s] + "</span>" + (f.paga ? '<br><small>' + (f.nf ? "NF " + esc(f.nf) : '<span class="atrasado">emitir nota</span>') + "</small>" : "") + "</td></tr>";
    }).join("") : '<tr><td colspan="5" class="vazio">Nada aqui.</td></tr>';
    $$("[data-fat]").forEach(tr => tr.onclick = () => abrirFatura(d.faturas.find(f => f.id === tr.dataset.fat)));

    // Serviços
    $("#tab-serv").innerHTML = d.servicos.map(s => '<tr data-serv="' + s.id + '"><td><strong>' + esc(s.nome) + "</strong><br><small>" + esc(s.desc) + "</small></td><td>" + (s.valor ? brl(s.valor) : "a combinar") + "</td><td>" + (s.tipo === "mensal" ? "Mensal" : "Único") + "</td><td>" + esc(s.codigo || "") + "</td></tr>").join("");
    $$("[data-serv]").forEach(tr => tr.onclick = () => editarServico(d.servicos.find(s => s.id === tr.dataset.serv)));

    // Dados da agência
    const e = d.empresa;
    $$("[data-emp]").forEach(inp => { if (document.activeElement !== inp) inp.value = e[inp.dataset.emp] || ""; });
  }

  // ---------- Pedido ----------
  function editarPedido(p) {
    const d = garantir(), novo = !p;
    p = p ? JSON.parse(JSON.stringify(p)) : { id: id(), numero: proximoNumero("pedido", hoje().slice(0, 4)), clienteId: "", data: hoje(), status: "orcamento", entrega: "", obs: "", itens: [{ servico: d.servicos[0].nome, desc: d.servicos[0].desc, qtd: 1, valor: d.servicos[0].valor, codigo: d.servicos[0].codigo }], parcelas: [] };
    const temFat = !novo && d.faturas.some(f => f.pedidoId === p.id);
    const linhaItem = (i, k) => '<div class="it" data-k="' + k + '"><select class="it-serv">' + opt(d.servicos.map(s => s.nome).concat(["Outro"]), i.servico) + '</select><input class="it-desc" value="' + esc(i.desc) + '" placeholder="Descrição"><input class="it-qtd" type="number" min="1" value="' + esc(i.qtd) + '" title="Quantidade"><input class="it-val" value="' + esc(i.valor) + '" inputmode="decimal" title="Valor unitário"><button type="button" class="x it-x" title="Tirar">×</button></div>';
    const linhaParc = (pc, k) => '<div class="pc" data-k="' + k + '"><input class="pc-desc" value="' + esc(pc.desc) + '"><input class="pc-venc" type="date" value="' + esc(pc.venc) + '"><input class="pc-val" value="' + esc(pc.valor) + '" inputmode="decimal"><button type="button" class="x pc-x" title="Tirar">×</button></div>';
    P.abrir("<h2>" + (novo ? "Novo pedido" : "Pedido " + esc(p.numero)) + "</h2>" +
      '<label>Cliente<select id="p-cli"><option value="">— escolha —</option>' + opt(d.clientes.slice().sort((x, y) => x.nome.localeCompare(y.nome)).map(c => [c.id, (c.empresa ? c.empresa + " · " : "") + c.nome]), p.clienteId) + "</select></label>" +
      '<div class="tres"><label>Número<input id="p-num" value="' + esc(p.numero) + '"></label><label>Data<input id="p-data" type="date" value="' + esc(p.data) + '"></label><label>Situação<select id="p-st">' + opt(ST_PED, p.status) + "</select></label></div>" +
      '<label>Entrega prevista<input id="p-ent" type="date" value="' + esc(p.entrega) + '"></label>' +
      '<h3 class="sub-t">Serviços <small>(quantidade × valor)</small></h3><div id="p-itens">' + p.itens.map(linhaItem).join("") + '</div><button type="button" class="btn claro mini" id="p-add-it">+ Serviço</button>' +
      '<p class="total-ped">Total do pedido: <b id="p-total"></b></p>' +
      '<h3 class="sub-t">Como vai pagar</h3>' +
      '<div class="gerador"><label>Entrada<input id="g-ent" inputmode="decimal" placeholder="0"></label><label>Restante na entrega<input id="g-rest" inputmode="decimal" placeholder="0"></label><label>Mensalidades<input id="g-nm" type="number" min="0" placeholder="0"></label><label>de R$<input id="g-vm" inputmode="decimal" placeholder="0"></label><label>1ª mensalidade em<input id="g-dm" type="date"></label><button type="button" class="btn claro mini" id="g-montar">Montar parcelas</button></div>' +
      '<div id="p-parc">' + p.parcelas.map(linhaParc).join("") + '</div><button type="button" class="btn claro mini" id="p-add-pc">+ Parcela</button><p class="sub" id="p-conf"></p>' +
      '<label>Observações<textarea id="p-obs" rows="2">' + esc(p.obs) + "</textarea></label>" +
      '<div class="acoes"><button class="btn" id="p-salvar">Salvar</button>' + (novo ? "" : '<button class="btn claro" id="p-imp">Imprimir pedido</button><button class="btn claro" id="p-fat">' + (temFat ? "Gerar faturas que faltam" : "Gerar as faturas") + '</button><button class="btn perigo" id="p-apagar">Apagar</button>') + "</div>",
      g => {
        const ler = () => {
          p.itens = $$(".it", g).map(el => ({ servico: $(".it-serv", el).value, desc: $(".it-desc", el).value.trim(), qtd: num($(".it-qtd", el).value) || 1, valor: num($(".it-val", el).value), codigo: (d.servicos.find(s => s.nome === $(".it-serv", el).value) || {}).codigo || "" }));
          p.parcelas = $$(".pc", g).map(el => ({ desc: $(".pc-desc", el).value.trim(), venc: $(".pc-venc", el).value, valor: num($(".pc-val", el).value), codigo: p.itens[0] ? p.itens[0].codigo : "" }));
        };
        const conferir = () => {
          ler(); const t = totalPedido(p), sp = p.parcelas.reduce((s, x) => s + x.valor, 0);
          $("#p-total", g).textContent = brl(t);
          $("#p-conf", g).innerHTML = p.parcelas.length ? (Math.abs(t - sp) < 0.01 ? "✔ As parcelas fecham com o total." : '<span class="atrasado">As parcelas somam ' + brl(sp) + " e o total é " + brl(t) + ".</span>") : "Monte as parcelas para gerar as faturas.";
        };
        const ligar = () => {
          $$(".it-serv", g).forEach(s => s.onchange = () => { const sv = d.servicos.find(x => x.nome === s.value); const el = s.closest(".it"); if (sv) { $(".it-desc", el).value = sv.desc; if (sv.valor) $(".it-val", el).value = sv.valor; } conferir(); });
          $$(".it-x", g).forEach(b => b.onclick = () => { b.closest(".it").remove(); conferir(); });
          $$(".pc-x", g).forEach(b => b.onclick = () => { b.closest(".pc").remove(); conferir(); });
          $$("input", g).forEach(i => i.oninput = conferir);
        };
        $("#p-add-it", g).onclick = () => { $("#p-itens", g).insertAdjacentHTML("beforeend", linhaItem({ servico: d.servicos[0].nome, desc: d.servicos[0].desc, qtd: 1, valor: d.servicos[0].valor }, 0)); ligar(); conferir(); };
        $("#p-add-pc", g).onclick = () => { $("#p-parc", g).insertAdjacentHTML("beforeend", linhaParc({ desc: "Parcela", venc: hoje(), valor: "" }, 0)); ligar(); conferir(); };
        $("#g-montar", g).onclick = () => {
          ler(); const ent = num($("#g-ent", g).value), rest = num($("#g-rest", g).value), nm = parseInt($("#g-nm", g).value) || 0, vm = num($("#g-vm", g).value), dm = $("#g-dm", g).value || somaMes($("#p-ent", g).value || hoje(), 1);
          const nome = (p.itens[0] || {}).servico || "Serviço", L = [];
          if (ent) L.push({ desc: "Entrada: " + nome + (rest ? " (1 de 2)" : ""), venc: $("#p-data", g).value || hoje(), valor: ent });
          if (rest) L.push({ desc: "Restante: " + nome + " (2 de 2), na entrega", venc: $("#p-ent", g).value || hoje(), valor: rest });
          for (let i = 0; i < nm; i++) L.push({ desc: "Mensalidade · " + (i + 1) + " de " + nm, venc: somaMes(dm, i), valor: vm });
          if (!L.length) { const t = totalPedido(p); if (t) L.push({ desc: "Pagamento único", venc: $("#p-data", g).value || hoje(), valor: t }); }
          $("#p-parc", g).innerHTML = L.map(linhaParc).join(""); ligar(); conferir();
        };
        ligar(); conferir();
        const gravar = () => {
          ler(); const cid = $("#p-cli", g).value; if (!cid) { toast("Escolha o cliente."); return false; }
          Object.assign(p, { clienteId: cid, numero: $("#p-num", g).value.trim() || p.numero, data: $("#p-data", g).value, status: $("#p-st", g).value, entrega: $("#p-ent", g).value, obs: $("#p-obs", g).value });
          const i = d.pedidos.findIndex(x => x.id === p.id); if (i >= 0) d.pedidos[i] = p; else d.pedidos.push(p);
          if (p.status === "cancelado") d.faturas.filter(f => f.pedidoId === p.id && !f.paga).forEach(f => f.cancelada = 1);
          return true;
        };
        $("#p-salvar", g).onclick = () => { if (gravar()) { P.salvar(); P.fechar(); toast("Pedido salvo."); } };
        if (!novo) {
          $("#p-imp", g).onclick = () => { if (gravar()) { P.salvar(); imprimirPedido(p); } };
          $("#p-fat", g).onclick = () => { if (!gravar()) return; if (!p.parcelas.length) return toast("Monte as parcelas primeiro."); if (p.status === "orcamento") p.status = "aprovado"; gerarFaturas(p); P.salvar(); P.fechar(); irPara("faturas"); };
          $("#p-apagar", g).onclick = () => { if (d.faturas.some(f => f.pedidoId === p.id && f.paga)) return toast("Este pedido tem faturas pagas: mude a situação para Cancelado."); if (confirm("Apagar o pedido " + p.numero + " e as faturas dele?")) { d.pedidos = d.pedidos.filter(x => x.id !== p.id); d.faturas = d.faturas.filter(f => f.pedidoId !== p.id); P.salvar(); P.fechar(); } };
        }
      });
  }

  // ---------- Fatura ----------
  function cobranca(f) {
    const c = P.cli(f.clienteId), e = D().empresa, s = situacao(f);
    return "Olá, " + (c.nome || "").split(" ")[0] + "! Aqui é da " + e.fantasia + ". " + (s === "vencida" ? "A fatura " + f.numero + " (" + f.desc + ") venceu em " + dataBR(f.venc) : "Segue a fatura " + f.numero + " (" + f.desc + "), com vencimento em " + dataBR(f.venc)) + ", no valor de " + brl(f.valor) + "." + (e.pix ? " PIX: " + e.pix + " (" + e.razao + ")." : "") + " Depois é só mandar o comprovante por aqui. Obrigado!";
  }
  function abrirFatura(f) {
    const d = D(), c = P.cli(f.clienteId), s = situacao(f);
    P.abrir("<h2>Fatura " + esc(f.numero) + ' <span class="pill fs-' + s + '">' + ROT[s] + "</span></h2>" +
      '<p class="sub"><b>' + esc(c.razao || c.empresa || c.nome) + "</b>" + (c.doc ? " · " + esc(c.doc) : "") + "</p>" +
      '<div class="duas"><label>Descrição<input id="fa-desc" value="' + esc(f.desc) + '"></label><label>Valor<input id="fa-val" inputmode="decimal" value="' + esc(f.valor) + '"></label></div>' +
      '<div class="duas"><label>Vencimento<input id="fa-venc" type="date" value="' + esc(f.venc) + '"></label><label>Emissão<input id="fa-emi" type="date" value="' + esc(f.emissao) + '"></label></div>' +
      '<div class="bloco-int"><h3 class="sub-t">Pagamento</h3><div class="duas"><label>Pago em<input id="fa-pago" type="date" value="' + esc(f.paga) + '"></label><label>Forma<select id="fa-forma">' + opt([""].concat(FORMAS), f.forma) + "</select></label></div>" + (f.paga ? "" : '<button class="btn claro mini" id="fa-pagou">Recebi hoje</button>') + "</div>" +
      '<div class="bloco-int"><h3 class="sub-t">Nota fiscal (NFS-e da Prefeitura)</h3><div class="duas"><label>Número da nota<input id="fa-nf" value="' + esc(f.nf) + '" placeholder="Depois de emitir"></label><label>Emitida em<input id="fa-nfd" type="date" value="' + esc(f.nfData) + '"></label></div><button class="btn claro mini" id="fa-emitir">Emitir na Prefeitura (dados prontos)</button></div>' +
      '<div class="msg-pronta"><span class="rot">COBRANÇA PRONTA</span><span>' + esc(cobranca(f)) + "</span></div>" +
      '<div class="acoes"><button class="btn" id="fa-salvar">Salvar</button><button class="btn claro" id="fa-imp">Fatura em PDF</button><button class="btn claro" id="fa-zap">Cobrar no WhatsApp</button>' + (f.paga ? '<button class="btn claro" id="fa-rec">Recibo</button>' : "") + '<button class="btn perigo" id="fa-canc">' + (f.cancelada ? "Reativar" : "Cancelar") + "</button></div>",
      g => {
        const gravar = () => Object.assign(f, { desc: $("#fa-desc", g).value.trim(), valor: num($("#fa-val", g).value), venc: $("#fa-venc", g).value, emissao: $("#fa-emi", g).value, paga: $("#fa-pago", g).value, forma: $("#fa-forma", g).value, nf: $("#fa-nf", g).value.trim(), nfData: $("#fa-nfd", g).value || ($("#fa-nf", g).value.trim() && !f.nfData ? hoje() : f.nfData) });
        $("#fa-salvar", g).onclick = () => { gravar(); P.salvar(); P.fechar(); toast("Fatura salva."); };
        if ($("#fa-pagou", g)) $("#fa-pagou", g).onclick = () => { $("#fa-pago", g).value = hoje(); if (!$("#fa-forma", g).value) $("#fa-forma", g).value = "PIX"; gravar(); P.salvar(); toast("Pagamento anotado. Agora emita a nota."); abrirFatura(f); };
        $("#fa-imp", g).onclick = () => { gravar(); P.salvar(); imprimirFatura(f); };
        $("#fa-zap", g).onclick = () => { const t = P.soNumeros(c.telefone); if (!t) return toast("Cliente sem WhatsApp no cadastro."); window.open("https://wa.me/" + t + "?text=" + encodeURIComponent(cobranca(f)), "_blank", "noopener"); };
        if ($("#fa-rec", g)) $("#fa-rec", g).onclick = () => imprimirRecibo(f);
        $("#fa-emitir", g).onclick = () => { gravar(); P.salvar(); emitirNota(f); };
        $("#fa-canc", g).onclick = () => { if (!f.cancelada && f.paga) return toast("Fatura paga não pode ser cancelada."); f.cancelada = f.cancelada ? 0 : 1; P.salvar(); P.fechar(); };
      });
  }

  function emitirNota(f) {
    const c = P.cli(f.clienteId), e = D().empresa;
    const campos = [["Tomador (CNPJ/CPF)", c.doc || "PENDENTE: cadastre o CNPJ do cliente"], ["Razão social do tomador", c.razao || c.empresa || c.nome], ["Endereço do tomador", c.endereco || "PENDENTE"], ["E-mail do tomador", c.email || ""], ["Código do serviço (LC 116)", f.codigo || "confira na lista da Prefeitura"], ["Descrição do serviço", f.desc + ". Ref. fatura " + f.numero + (f.paga ? ", paga em " + dataBR(f.paga) : "") + "."], ["Valor do serviço", brl(f.valor).replace("R$", "").trim()], ["Município da prestação", e.municipio]];
    P.abrir("<h2>Emitir a nota da fatura " + esc(f.numero) + "</h2><p class=\"sub\">Abra o emissor da Prefeitura e copie cada campo. Depois volte, escreva o número da nota na fatura e salve.</p>" +
      campos.map((k, i) => '<div class="copia"><small>' + esc(k[0]) + "</small><div><span>" + esc(k[1]) + '</span><button class="btn claro mini" data-cp="' + i + '">Copiar</button></div></div>').join("") +
      '<p class="sub">Os códigos de serviço são sugestões: confirme na lista do emissor da Prefeitura de ' + esc(e.municipio) + ".</p>" +
      '<div class="acoes">' + (e.emissor ? '<a class="btn" href="' + esc(e.emissor) + '" target="_blank" rel="noopener">Abrir o emissor da Prefeitura</a>' : '<span class="sub">Cadastre o endereço do emissor em "Pedidos › Dados da agência".</span>') + '<button class="btn claro" id="nf-voltar">Voltar para a fatura</button></div>',
      g => {
        $$("[data-cp]", g).forEach(b => b.onclick = () => navigator.clipboard.writeText(campos[b.dataset.cp][1]).then(() => toast("Copiado.")));
        $("#nf-voltar", g).onclick = () => abrirFatura(f);
      });
  }

  // ---------- Documentos para imprimir / PDF ----------
  const CSS_DOC = "@page{size:A4;margin:14mm 17mm}*{box-sizing:border-box}body{font-family:Arial,Helvetica,sans-serif;font-size:9.5pt;color:#1d2033;margin:0;line-height:1.45}.topo{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:3px solid #1d2033;padding-bottom:5mm;margin-bottom:6mm}.marca b{font-size:17pt}.marca small{display:block;color:#5b6075;font-size:8.5pt;margin-top:1mm}.num{text-align:right}.num h1{margin:0;font-size:19pt;letter-spacing:.08em}.num div{font-size:9pt;color:#5b6075}.cols{display:flex;gap:8mm;margin-bottom:5mm}.cols>div{flex:1;background:#f5f6fa;border-radius:3mm;padding:4mm 5mm}h3{margin:0 0 1.5mm;font-size:7.5pt;text-transform:uppercase;letter-spacing:.08em;color:#5b6075}table{width:100%;border-collapse:collapse;margin:2mm 0 4mm}th{font-size:7.5pt;text-transform:uppercase;letter-spacing:.06em;color:#5b6075;text-align:left;border-bottom:1px solid #c9ccd8;padding:2mm}td{padding:1.8mm 2mm;border-bottom:1px solid #e6e8ef;vertical-align:top}.v{text-align:right;white-space:nowrap}.tot td{border:0;font-weight:bold;font-size:12pt}h2{font-size:10.5pt;margin:5mm 0 1mm}.caixa{border:1px dashed #9aa0b5;border-radius:3mm;padding:4mm 5mm;margin-top:3mm}.sel{display:inline-block;padding:1mm 3mm;border-radius:2mm;background:#e8f6ee;color:#137a3e;font-weight:bold}.ass{margin-top:22mm;display:flex;gap:14mm}.ass div{flex:1;border-top:1px solid #1d2033;text-align:center;padding-top:2mm;font-size:8.5pt}.pe{margin-top:6mm;font-size:8pt;color:#5b6075}";
  function cab(titulo, linhas) { const e = D().empresa; return '<div class="topo"><div class="marca"><b>' + esc(e.fantasia.toUpperCase()) + "</b><small>" + esc(e.razao) + "<br>CNPJ " + esc(e.cnpj) + " · " + esc(e.endereco) + "<br>" + esc(e.whats) + " · " + esc(e.site) + '</small></div><div class="num"><h1>' + titulo + "</h1><div>" + linhas.join("<br>") + "</div></div></div>"; }
  function blocoCliente(c, ref) { return '<div class="cols"><div><h3>Cliente</h3><b>' + esc(c.razao || c.empresa || c.nome) + "</b><br>" + (c.empresa && c.razao ? esc(c.empresa) + " · " : "") + (c.doc ? (String(c.doc).replace(/\D/g, "").length > 11 ? "CNPJ " : "CPF ") + esc(c.doc) : "") + "<br>" + esc(c.endereco || c.cidade || "") + "</div><div><h3>Referência</h3>" + ref + "</div></div>"; }
  // Abre a impressão (no celular e no computador dá para "Salvar como PDF") sem abrir janela nova
  function janela(titulo, corpo) {
    let f = $("#doc-impressao");
    if (f) f.remove();
    f = document.createElement("iframe"); f.id = "doc-impressao"; f.title = titulo;
    f.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden";
    document.body.appendChild(f);
    const doc = f.contentWindow.document;
    doc.open(); doc.write('<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><title>' + esc(titulo) + "</title><style>" + CSS_DOC + "</style></head><body>" + corpo + "</body></html>"); doc.close();
    const tituloAntes = document.title; document.title = titulo; // vira o nome do arquivo PDF
    setTimeout(() => { f.contentWindow.focus(); f.contentWindow.print(); setTimeout(() => document.title = tituloAntes, 1500); }, 250);
  }
  function imprimirPedido(p) {
    const c = P.cli(p.clienteId), e = D().empresa;
    janela("Pedido " + p.numero, cab("PEDIDO", ["Nº " + esc(p.numero), "Data: " + dataBR(p.data), p.entrega ? "Entrega: " + dataBR(p.entrega) : ""]) +
      blocoCliente(c, "Situação: <b>" + (ST_PED.find(s => s[0] === p.status) || [, ""])[1] + "</b><br>Total: <b>" + brl(totalPedido(p)) + "</b>") +
      "<table><tr><th>Serviço</th><th>Qtd.</th><th class=v>Valor unit.</th><th class=v>Total</th></tr>" + p.itens.map(i => "<tr><td><b>" + esc(i.servico) + "</b><br>" + esc(i.desc) + "</td><td>" + i.qtd + "</td><td class=v>" + brl(i.valor) + "</td><td class=v>" + brl(i.qtd * i.valor) + "</td></tr>").join("") + '<tr class="tot"><td colspan=3 class=v>TOTAL</td><td class=v>' + brl(totalPedido(p)) + "</td></tr></table>" +
      (p.parcelas.length ? "<h2>Pagamento</h2><table><tr><th>Parcela</th><th>Vencimento</th><th class=v>Valor</th></tr>" + p.parcelas.map(x => "<tr><td>" + esc(x.desc) + "</td><td>" + dataBR(x.venc) + "</td><td class=v>" + brl(x.valor) + "</td></tr>").join("") + "</table>" : "") +
      (p.obs ? '<div class="caixa">' + esc(p.obs) + "</div>" : "") +
      '<div class="ass"><div>' + esc(e.fantasia) + "</div><div>" + esc(c.razao || c.empresa || c.nome) + "<br>De acordo</div></div>");
  }
  function imprimirFatura(f) {
    const c = P.cli(f.clienteId), e = D().empresa, p = D().pedidos.find(x => x.id === f.pedidoId);
    const prox = D().faturas.filter(x => x.pedidoId === f.pedidoId && x.id !== f.id && !x.paga && !x.cancelada).sort((a, b) => a.venc.localeCompare(b.venc));
    janela("Fatura " + f.numero, cab("FATURA", ["Nº " + esc(f.numero), "Emissão: " + dataBR(f.emissao), "Vencimento: " + dataBR(f.venc)]) +
      blocoCliente(c, p ? "Pedido " + esc(p.numero) + " de " + dataBR(p.data) + "<br>Valor total do pedido: <b>" + brl(totalPedido(p)) + "</b>" : "") +
      "<table><tr><th>Descrição</th><th>Vencimento</th><th class=v>Valor</th></tr><tr><td><b>" + esc(f.desc) + "</b></td><td>" + dataBR(f.venc) + "</td><td class=v><b>" + brl(f.valor) + '</b></td></tr><tr class="tot"><td colspan=2 class=v>VALOR DESTA FATURA</td><td class=v>' + brl(f.valor) + "</td></tr></table>" +
      (f.paga ? '<p><span class="sel">PAGA em ' + dataBR(f.paga) + (f.forma ? " · " + esc(f.forma) : "") + "</span></p>" : "") +
      (prox.length ? "<h2>Próximas cobranças</h2><table><tr><th>Descrição</th><th>Vencimento</th><th class=v>Valor</th></tr>" + prox.map(x => "<tr><td>" + esc(x.desc) + "</td><td>" + dataBR(x.venc) + "</td><td class=v>" + brl(x.valor) + "</td></tr>").join("") + "</table>" : "") +
      (f.paga ? "" : '<h2>Como pagar</h2><div class="caixa">PIX · chave: <b>' + (esc(e.pix) || "________________________") + "</b><br>Favorecido: " + esc(e.razao) + " · CNPJ " + esc(e.cnpj) + "<br>Envie o comprovante pelo WhatsApp " + esc(e.whats) + ". A Nota Fiscal de Serviço eletrônica (NFS-e) é emitida pela Prefeitura de " + esc(e.municipio) + " após o pagamento.</div>") +
      '<p class="pe">Atraso: multa de 2%, juros de 1% ao mês e correção pelo IPCA, conforme o contrato. Esta fatura não substitui a nota fiscal.</p>');
  }
  function imprimirRecibo(f) {
    const c = P.cli(f.clienteId), e = D().empresa;
    janela("Recibo " + f.numero, cab("RECIBO", ["Fatura " + esc(f.numero), "Pago em " + dataBR(f.paga)]) +
      '<p style="font-size:11pt;line-height:1.8">Recebemos de <b>' + esc(c.razao || c.empresa || c.nome) + "</b>" + (c.doc ? ", inscrita sob o nº " + esc(c.doc) : "") + ", a importância de <b>" + brl(f.valor) + "</b>, referente a <b>" + esc(f.desc) + "</b>, paga em " + dataBR(f.paga) + (f.forma ? " por " + esc(f.forma) : "") + ", dando plena quitação desta parcela." + (f.nf ? " Nota fiscal nº " + esc(f.nf) + "." : "") + "</p>" +
      '<p style="text-align:right">' + esc(e.municipio) + " - MG, " + new Date().toLocaleDateString("pt-BR", { day: "numeric", month: "long", year: "numeric" }) + '.</p><div class="ass"><div>' + esc(e.razao) + "<br>CNPJ " + esc(e.cnpj) + "</div></div>");
  }

  // ---------- Serviços ----------
  function editarServico(s) {
    const d = D(), novo = !s;
    s = s || { id: id(), nome: "", valor: "", tipo: "unico", codigo: "", desc: "" };
    P.abrir("<h2>" + (novo ? "Novo serviço" : esc(s.nome)) + "</h2>" +
      '<label>Nome<input id="sv-nome" value="' + esc(s.nome) + '"></label><label>Descrição (vai no pedido e na nota)<textarea id="sv-desc" rows="2">' + esc(s.desc) + "</textarea></label>" +
      '<div class="tres"><label>Valor padrão<input id="sv-val" inputmode="decimal" value="' + esc(s.valor) + '"></label><label>Cobrança<select id="sv-tipo">' + opt([["unico", "Única"], ["mensal", "Mensal"]], s.tipo) + '</select></label><label>Código do serviço (NFS-e)<input id="sv-cod" value="' + esc(s.codigo) + '" placeholder="01.07"></label></div>' +
      '<div class="acoes"><button class="btn" id="sv-salvar">Salvar</button>' + (novo ? "" : '<button class="btn perigo" id="sv-apagar">Apagar</button>') + "</div>",
      g => {
        $("#sv-salvar", g).onclick = () => { s.nome = $("#sv-nome", g).value.trim(); if (!s.nome) return toast("Escreva o nome."); Object.assign(s, { desc: $("#sv-desc", g).value.trim(), valor: num($("#sv-val", g).value), tipo: $("#sv-tipo", g).value, codigo: $("#sv-cod", g).value.trim() }); if (novo) d.servicos.push(s); P.salvar(); P.fechar(); toast("Serviço salvo."); };
        if (!novo) $("#sv-apagar", g).onclick = () => { if (confirm("Apagar o serviço " + s.nome + "?")) { d.servicos = d.servicos.filter(x => x !== s); P.salvar(); P.fechar(); } };
      });
  }

  // ---------- Ligações ----------
  function irPara(aba) { const b = $('#menu button[data-aba="' + aba + '"]'); if (b) b.click(); }
  $$("[data-fin]").forEach(b => b.onclick = () => ({ pedido: () => editarPedido(), servico: () => editarServico() })[b.dataset.fin]());
  $$(".fat-filtros button").forEach(b => b.onclick = () => { $$(".fat-filtros button").forEach(x => x.classList.toggle("ativo", x === b)); desenhar(); });
  $("#busca-ped").oninput = desenhar; $("#busca-fat").oninput = desenhar;
  $$("[data-emp]").forEach(inp => inp.onchange = () => { garantir().empresa[inp.dataset.emp] = inp.value.trim(); P.salvar(); toast("Dados da agência salvos."); });
  $$("[data-ir]").forEach(b => b.onclick = () => irPara(b.dataset.ir));

  window.AGF = { desenhar };
  desenhar();
})();
