// Pixel da Meta: só carrega depois que a pessoa aceita. Aviso em privacidade.html
(function () {
  const PIXEL = "1557665129757545", CHAVE = "medicao-anuncios";
  const ler = () => { try { return localStorage.getItem(CHAVE); } catch (e) { return null; } };
  const salvar = v => { try { localStorage.setItem(CHAVE, v); } catch (e) {} };
  const curso = { content_name: "Equipe IA Pronta", content_category: "Curso", value: 47.90, currency: "BRL" };
  let ligado = false;

  function ligar() {
    if (ligado || !/^\d+$/.test(PIXEL)) return;
    ligado = true;
    !function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?
    n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;
    n.push=n;n.loaded=!0;n.version="2.0";n.queue=[];t=b.createElement(e);t.async=!0;
    t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,
    document,"script","https://connect.facebook.net/en_US/fbevents.js");
    fbq("set", "autoConfig", false, PIXEL); // não coleta cliques e textos por conta própria
    fbq("init", PIXEL);
    fbq("track", "PageView");
    fbq("track", "ViewContent", curso);
  }

  document.addEventListener("click", e => {
    if (ligado && e.target.closest && e.target.closest(".comprar")) fbq("track", "InitiateCheckout", curso);
  }, true);

  function perguntar() {
    const d = document.createElement("div");
    d.className = "medicao"; d.setAttribute("role", "region"); d.setAttribute("aria-label", "Aviso de privacidade");
    d.innerHTML = '<p>Podemos usar o Pixel da Meta para saber se os nossos anúncios funcionam? <a href="/equipe-ia/privacidade.html">Saiba mais</a></p>' +
      '<div><button type="button" data-v="nao">Recusar</button><button type="button" data-v="sim">Aceitar</button></div>';
    d.addEventListener("click", e => {
      const v = e.target.dataset.v; if (!v) return;
      salvar(v); d.remove();
      if (v === "sim") ligar();
    });
    document.body.appendChild(d);
  }

  const css = document.createElement("style");
  css.textContent = ".medicao{position:fixed;left:16px;right:16px;bottom:16px;z-index:80;max-width:520px;margin:auto;background:#fff;color:#0F172A;border-radius:14px;padding:16px 18px;box-shadow:0 10px 40px #0009;font:15px/1.45 Inter,Arial,sans-serif}" +
    ".medicao p{margin:0 0 12px}.medicao a{color:#1D4ED8}.medicao div{display:flex;gap:10px}" +
    ".medicao button{flex:1;min-height:44px;border:2px solid #0F172A;border-radius:10px;background:#fff;color:#0F172A;font:700 15px Inter,Arial,sans-serif;cursor:pointer}" +
    ".medicao button:hover{background:#F3F5FA}.medicao button:focus-visible{outline:3px solid #1D4ED8;outline-offset:2px}" +
    "@media(max-width:800px){.medicao{bottom:92px}}";
  document.head.appendChild(css);

  if (ler() === "sim") ligar();
  else if (ler() !== "nao") perguntar();
})();
