// Conexão Supabase e utilidades compartilhadas por todas as páginas.
// (A chave "publishable" é pública por natureza; a segurança real vem das políticas RLS do Supabase.)
const supabaseUrl = "https://vxrmaqdezjfizlbjmpuj.supabase.co";
const supabaseKey = "sb_publishable_th74EEn9qPhWqlvnjXpuqA_L3T3v4wC";
const supabaseClient = window.supabase.createClient(supabaseUrl, supabaseKey);

const paginaPrivada = document.body.dataset.acesso === "privado";

function escaparHTML(valor) {
  return String(valor ?? "")
    .replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;").replaceAll("'", "&#039;");
}

function moeda(valor) {
  return Number(valor || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function avisar(texto, tipo = "ok") {
  let area = document.querySelector(".toasts");
  if (!area) {
    area = document.createElement("div");
    area.className = "toasts";
    area.setAttribute("role", "status");
    document.body.appendChild(area);
  }
  const toast = document.createElement("div");
  toast.className = "toast " + tipo;
  toast.textContent = texto;
  area.appendChild(toast);
  setTimeout(() => toast.remove(), 4000);
}

async function sair() {
  await supabaseClient.auth.signOut();
  window.location.replace("index.html");
}

function montarLayout(email) {
  const main = document.querySelector("main.conteudo");
  if (!main) return;
  const atual = document.body.dataset.pagina;
  const links = [
    ["dashboard", "dashboard.html", "Produtos"],
    ["cadastro", "form_prod.html", "Cadastrar produto"],
    ["entradas", "entradas.html", "Entradas"],
    ["saidas", "saidas.html", "Saídas"],
    ["relatorios", "relatorios.html", "Relatórios"],
  ];
  const topo = document.createElement("header");
  topo.className = "topo";
  topo.innerHTML =
    '<button class="btn-menu" type="button" aria-label="Abrir menu">☰</button>' +
    '<span class="marca">Controle de Estoque</span>' +
    '<span class="usuario">' + escaparHTML(email) + "</span>" +
    '<button class="btn-sair" type="button">Sair</button>';

  const menu = document.createElement("nav");
  menu.className = "menu";
  menu.setAttribute("aria-label", "Menu principal");
  menu.innerHTML = "<h2>Menu</h2>" + links.map(([id, href, nome]) =>
    '<a href="' + href + '"' + (id === atual ? ' class="ativo" aria-current="page"' : "") + ">" + nome + "</a>"
  ).join("");

  const layout = document.createElement("div");
  layout.className = "layout";
  const fundo = document.createElement("div");
  fundo.className = "fundo-menu";
  layout.append(menu, main);
  document.body.prepend(topo, layout, fundo);

  const alternar = (aberto) => {
    menu.classList.toggle("aberto", aberto);
    document.body.classList.toggle("menu-aberto", aberto);
  };
  topo.querySelector(".btn-menu").addEventListener("click", () => alternar(!menu.classList.contains("aberto")));
  fundo.addEventListener("click", () => alternar(false));
  menu.addEventListener("click", () => alternar(false));
  topo.querySelector(".btn-sair").addEventListener("click", sair);
}

async function protegerPagina() {
  if (!paginaPrivada) return;
  const { data, error } = await supabaseClient.auth.getSession();
  if (error || !data.session) {
    window.location.replace("index.html");
    return;
  }
  montarLayout(data.session.user.email);
  document.body.classList.remove("aguardando");
}

supabaseClient.auth.onAuthStateChange((evento) => {
  if (evento === "SIGNED_OUT" && paginaPrivada) window.location.replace("index.html");
});

protegerPagina();
