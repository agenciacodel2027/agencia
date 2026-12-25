// Conversa com a função "cursos" da Pingou. Preço, pagamento e aulas são conferidos lá.
var API = window.CURSOS_API || "https://isvsjccvhjbqobswcrhs.supabase.co/functions/v1/cursos/";
var $ = function (id) { return document.getElementById(id); };
var reais = function (c) { return (c / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" }); };
function pedir(rota, dados) {
  return fetch(API + rota, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(dados) })
    .then(function (r) { return r.json(); }, function () { throw new Error("Sem conexão. Confira a internet e tente de novo."); })
    .then(function (d) { if (!d.ok) throw new Error(d.erro || "Algo deu errado. Tente de novo."); return d; });
}
// A chave fica depois do #: não vai para o servidor do site nem para o histórico de acessos dele.
function chaveDoLink() { var c = location.hash.slice(1); return /^[a-f0-9]{40}$/.test(c) ? c : ""; }
function linkDasAulas(chave) { return new URL("/cursos/aulas/", location.href).href + "#" + chave; }
function avisoTeste(d) { if (d.teste && !$("teste")) { var e = document.createElement("div"); e.id = "teste"; e.className = "teste"; e.textContent = "Modo de teste: nenhum pagamento é de verdade."; document.body.prepend(e); } }
