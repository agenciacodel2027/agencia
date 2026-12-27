(function () {
  const AG = window.AG || {};
  const $ = (s, el) => (el || document).querySelector(s);
  const esc = t => String(t == null ? "" : t).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  document.querySelectorAll("[data-ag=nome]").forEach(el => el.textContent = AG.nome || "Agência");

  // Contato e rodapé
  const zapLink = txt => AG.whatsapp ? "https://wa.me/" + AG.whatsapp + "?text=" + encodeURIComponent(txt) : "";
  $("#dados-contato").innerHTML =
    "<strong>" + esc(AG.nome) + "</strong><br>" + esc(AG.endereco) + "<br>CNPJ " + esc(AG.cnpj) +
    (AG.whatsapp ? '<br><a href="' + esc(zapLink("[Site AgênciaTecBR · Contato]\nOlá! Vim pelo site da agência e quero falar com a equipe.")) + '" target="_blank" rel="noopener">WhatsApp (' + AG.whatsapp.slice(2, 4) + ") " + AG.whatsapp.slice(4, 9) + "-" + AG.whatsapp.slice(9) + "</a>" : "") +
    (AG.email ? '<br><a href="mailto:' + esc(AG.email) + '">' + esc(AG.email) + "</a>" : "") +
    (AG.instagram ? '<br><a href="https://instagram.com/' + esc(AG.instagram.replace("@", "")) + '" target="_blank" rel="noopener">' + esc(AG.instagram) + "</a>" : "");
  $("#rodape").textContent = (AG.razao || "") + " · CNPJ " + (AG.cnpj || "");

  // Trabalhos realizados (vêm da plataforma)
  const ILU = { t1: "ilustracoes/prefeitura.svg", t2: "ilustracoes/imobiliaria.svg", t3: "ilustracoes/portal-radio.svg", t4: "ilustracoes/painel-dados.svg", t5: "ilustracoes/transmissao.svg", t6: "ilustracoes/natal.svg", t7: "ilustracoes/radio-fm.svg", t8: "ilustracoes/marca.svg", t9: "ilustracoes/identidade.svg", t10: "ilustracoes/marketing.svg", t11: "ilustracoes/vestibular.svg", t12: "ilustracoes/agro.svg", t13: "ilustracoes/filmagem.svg", t14: "ilustracoes/expo.svg" };
  const lista = ((window.AG_TRABALHOS || {}).trabalhos || []).filter(t => t.site !== false).map(t => Object.assign({}, t, { foto: t.foto || ILU[t.id] || "" }));
  $("#lista-trabalhos").innerHTML = lista.map(t => {
    const tag = t.link ? "a" : "div";
    const href = t.link ? ' href="' + esc(t.link) + '" target="_blank" rel="noopener"' : "";
    return "<" + tag + ' class="proj sobe' + (t.criador ? " destaque" : "") + '"' + href + '>' +
      '<div class="capa" style="background:' + esc(t.cor || "#15140F") + '">' + (t.foto ? '<img src="' + esc(t.foto) + '" alt="' + esc(t.titulo) + '" loading="lazy">' : "<strong>" + esc(t.titulo) + "</strong>") + "</div>" +
      '<div class="info">' + (t.criador ? '<span class="selo-criador">Criação nossa</span>' : "") + '<h3>' + esc(t.titulo) + '</h3><span class="tipo">' + esc(t.tipo) + (t.ano ? " · " + esc(t.ano) : "") + "</span><p>" + esc(t.texto) + "</p>" +
      (t.link ? '<span class="ver">' + esc(t.botao || "Ver site") + ' ↗</span>' : "") + "</div></" + tag + ">";
  }).join("");

  // Escolha de plano preenche o formulário
  document.querySelectorAll("[data-plano]").forEach(b => b.addEventListener("click", () => {
    const m = $("#form-contato [name=msg]"); m.value = "Tenho interesse no plano " + b.dataset.plano + ". ";
  }));

  // Formulário -> WhatsApp
  $("#form-contato").addEventListener("submit", e => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.target));
    const txt = "[Site AgênciaTecBR · Orçamento]\nOlá! Vim pelo formulário do site.\nNome: " + f.nome + (f.empresa ? "\nEmpresa: " + f.empresa : "") + "\nPreciso de: " + f.servico + (f.msg ? "\n" + f.msg : "");
    const url = zapLink(txt);
    if (url) window.open(url, "_blank", "noopener");
    else $("#form-aviso").textContent = "O WhatsApp da agência ainda vai ser ligado aqui. Volte em breve.";
  });

  // Assistente de atendimento: conversa guiada que entrega o cliente pronto no WhatsApp
  const caixa = $("#ia"), msgs = $("#ia-msgs"), opc = $("#ia-opcoes");
  const ficha = {};
  const diga = (t, quem) => { const p = document.createElement("p"); p.className = quem || "ela"; p.textContent = t; msgs.appendChild(p); msgs.scrollTop = msgs.scrollHeight; };
  const botoes = (lista, cb) => { opc.innerHTML = ""; lista.forEach(o => { const b = document.createElement("button"); b.textContent = o; b.onclick = () => { diga(o, "eu"); cb(o); }; opc.appendChild(b); }); };
  const pergunta = (cb, dica) => {
    opc.innerHTML = '<form><input placeholder="' + esc(dica) + '" required><button class="btn" style="padding:10px 16px">→</button></form>';
    const f = $("form", opc); $("input", f).focus();
    f.onsubmit = e => { e.preventDefault(); const v = $("input", f).value.trim(); if (!v) return; diga(v, "eu"); cb(v); };
  };
  const respostas = {
    "Site com painel": "Site rápido no celular, com painel para você mesmo atualizar fotos, preços e textos. Fica pronto em poucos dias.",
    "Atendimento com IA": "Um assistente como este, treinado com as informações da sua empresa, respondendo a qualquer hora e te passando quem quer comprar.",
    "Sistema de gestão": "Clientes, contratos, estoque ou agenda num painel só, com lembrete de quem retornar.",
    "Robô de automação": "Robôs que postam nas redes, juntam informações e fazem as tarefas repetitivas sem ninguém apertar botão.",
    "Aplicativo": "Aplicativo de verdade, com ícone na tela do cliente e publicação na Google Play. Foi assim que criamos o app VAZEI.",
    "Redes sociais e Google": "Artes e legendas prontas toda semana, postadas no horário certo, e a sua empresa bem cadastrada no Google.",
    "Rádio, portal ou painel": "Rádio online 24 horas, portal de notícias com robô de publicação ou painel com mapas e números que se atualizam sozinhos.",
    "Ainda não sei": "Sem problema. Conta pra gente o que está tomando o seu tempo que a gente sugere o caminho."
  };
  function comecar() {
    msgs.innerHTML = "";
    diga("Oi! Sou o assistente da " + (AG.nome || "agência") + ". Em 3 perguntas eu te deixo pronto para falar com a equipe.");
    diga("O que você está procurando?");
    if (AG.whatsapp) { const z = document.createElement("a"); z.className = "ia-direto"; z.href = zapLink("[Site AgênciaTecBR · Falar com pessoa]\nOlá! Vim pelo site da agência e prefiro falar direto com uma pessoa."); z.target = "_blank"; z.rel = "noopener"; z.textContent = "Prefiro falar direto com uma pessoa →"; msgs.appendChild(z); }
    botoes(Object.keys(respostas), s => {
      ficha.servico = s; diga(respostas[s]);
      setTimeout(() => { diga("Qual é o seu negócio? (ex.: loja de roupas, clínica, imobiliária)"); pergunta(n => {
        ficha.negocio = n; diga("Ótimo. E o seu nome?"); pergunta(nome => {
          ficha.nome = nome;
          diga("Prazer, " + nome.split(" ")[0] + "! Já deixei tudo anotado. É só tocar abaixo para mandar para a equipe no WhatsApp.");
          opc.innerHTML = "";
          const txt = "[Site AgênciaTecBR · Assistente]\nOlá! Já conversei com o assistente do site.\nNome: " + ficha.nome + "\nNegócio: " + ficha.negocio + "\nInteresse: " + ficha.servico;
          const url = zapLink(txt);
          const b = document.createElement(url ? "a" : "button"); b.className = "btn"; b.textContent = "Mandar no WhatsApp";
          if (url) { b.href = url; b.target = "_blank"; b.rel = "noopener"; } else b.onclick = () => diga("O WhatsApp da agência ainda vai ser ligado aqui. Enquanto isso, use o formulário de contato.");
          opc.appendChild(b);
          const r = document.createElement("button"); r.textContent = "Recomeçar"; r.onclick = comecar; opc.appendChild(r);
        }, "Seu nome");
      }, "Seu negócio"); }, 500);
    });
  }
  $("#ia-abrir").onclick = () => { caixa.hidden = !caixa.hidden; if (!caixa.hidden && !msgs.children.length) comecar(); };
  $("#ia-fechar").onclick = () => caixa.hidden = true;

  // Número de marcas: conta os quadros da seção de clientes (fica igual em todo lugar)
  const nMarcas = document.querySelectorAll("#clientes .marca-tile").length;
  if (nMarcas) document.querySelectorAll("[data-marcas]").forEach(el => el.textContent = nMarcas);

  // Menu do celular
  const cab = document.querySelector("header"), btnMenu = $("#menu-cel");
  const fecharMenu = () => { cab.classList.remove("menu-aberto"); btnMenu.setAttribute("aria-expanded", "false"); btnMenu.setAttribute("aria-label", "Abrir o menu"); };
  btnMenu.onclick = () => { const ab = cab.classList.toggle("menu-aberto"); btnMenu.setAttribute("aria-expanded", ab); btnMenu.setAttribute("aria-label", ab ? "Fechar o menu" : "Abrir o menu"); };
  document.querySelectorAll("#nav-site a").forEach(a => a.addEventListener("click", fecharMenu));
  document.addEventListener("keydown", e => { if (e.key === "Escape") { fecharMenu(); caixa.hidden = true; } });

  // Cabeçalho com sombra ao rolar e item do menu aceso na seção em que a pessoa está
  addEventListener("scroll", () => cab.classList.toggle("rolou", scrollY > 10), { passive: true });
  const links = Array.from(document.querySelectorAll("#nav-site a"));
  const ioMenu = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) links.forEach(a => a.classList.toggle("ativo", a.getAttribute("href") === "#" + e.target.id)); }), { rootMargin: "-45% 0px -50% 0px" });
  links.forEach(a => { const sec = document.querySelector(a.getAttribute("href")); if (sec) ioMenu.observe(sec); });

  // Entrada suave
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("vis"); io.unobserve(e.target); } }), { threshold: .1 });
  document.querySelectorAll(".sobe").forEach((el, i) => { el.style.transitionDelay = (i % 4) * 70 + "ms"; io.observe(el); });
})();
