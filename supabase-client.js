// =====================================================================
// supabase-client.js
//
// Arquivo COMPARTILHADO por todas as páginas. Antes, a URL e a chave do
// Supabase estavam copiadas em 5 arquivos, e cada um criava o seu próprio
// cliente (o que gera o aviso "Multiple GoTrueClient instances").
//
// Como usar em cada página (a ordem importa):
//   1) <script src=".../supabase-js@2"></script>   (biblioteca)
//   2) <script src="supabase-client.js"></script>  (este arquivo)
//   3) <script src="arquivo-da-pagina.js"></script>
// =====================================================================

const SUPABASE_URL = "https://vxrmaqdezjfizlbjmpuj.supabase.co";

// Chave "publishable": PODE ficar no navegador, ela é pública por design.
// Quem protege os dados de verdade são as regras (RLS) dentro do banco.
// NUNCA coloque aqui a chave "secret" nem a "service_role".
const SUPABASE_KEY = "sb_publishable_th74EEn9qPhWqlvnjXpuqA_L3T3v4wC";

const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

// ---------------------------------------------------------------------
// Login / logout
// ---------------------------------------------------------------------

// Chame no início de TODA página interna. Sem sessão, volta para o login.
// Atenção: isto é só conveniência de navegação. A proteção real dos dados
// está no RLS do banco, porque qualquer pessoa pode editar o JavaScript
// no próprio navegador.
async function exigirLogin() {
  const { data, error } = await supabaseClient.auth.getSession();

  if (error || !data.session) {
    window.location.replace("index.html");
    return null;
  }

  return data.session;
}

async function sair() {
  await supabaseClient.auth.signOut();
  window.location.replace("index.html");
}

// Qualquer elemento com o atributo data-sair faz logout de verdade
// (antes o "Sair" era só um link para o login e a sessão continuava ativa).
document.addEventListener("click", function (evento) {
  const alvo = evento.target.closest("[data-sair]");

  if (alvo) {
    evento.preventDefault();
    sair();
  }
});

// ---------------------------------------------------------------------
// Funções utilitárias
// ---------------------------------------------------------------------

function moeda(valor) {
  return Number(valor || 0).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

// As datas vêm do banco em UTC (timestamptz). Aqui são mostradas
// SEMPRE no horário de Brasília, independente do fuso do aparelho.
function dataHora(valor) {
  if (!valor) return "—";

  const data = new Date(valor);
  if (Number.isNaN(data.getTime())) return "—";

  return data.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" });
}

// Campo numérico em branco vale 0; texto inválido vira NaN (e o chamador
// recusa). Evita enviar "" para uma coluna numérica do banco.
function lerNumero(texto) {
  const limpo = String(texto ?? "").trim();
  return limpo === "" ? 0 : Number(limpo);
}

// Transforma o erro técnico do Supabase em texto legível.
// As mensagens das funções do banco (ex.: "Estoque insuficiente") já
// vêm em português e são mostradas como estão.
function mensagemDeErro(erro) {
  const texto = erro && erro.message ? erro.message : "";

  if (/failed to fetch|networkerror|load failed/i.test(texto)) {
    return "Sem conexão com o servidor. Verifique a internet e tente novamente.";
  }

  if (erro && erro.code === "42501") {
    return "Você não tem permissão para esta operação.";
  }

  return texto || "Erro desconhecido.";
}

// Espera o usuário parar de digitar antes de executar (usado na pesquisa).
function debounce(funcao, espera = 250) {
  let temporizador;

  return function (...argumentos) {
    clearTimeout(temporizador);
    temporizador = setTimeout(() => funcao.apply(this, argumentos), espera);
  };
}
