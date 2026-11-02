const loginForm = document.getElementById("loginForm");
const mensagemLogin = document.getElementById("mensagemLogin");

// Quem já está logado vai direto para o sistema.
supabaseClient.auth.getSession().then(({ data }) => {
  if (data.session) window.location.replace("dashboard.html");
});

loginForm.addEventListener("submit", async function (event) {
  event.preventDefault();
  const email = document.getElementById("usuario").value.trim();
  const senha = document.getElementById("senha").value;
  const botao = loginForm.querySelector('button[type="submit"]');

  mensagemLogin.textContent = "";
  botao.disabled = true;
  botao.textContent = "Entrando...";

  const { error } = await supabaseClient.auth.signInWithPassword({ email, password: senha });

  if (error) {
    console.error("Erro no login:", error.message);
    mensagemLogin.textContent = "Não foi possível entrar. Confira seu e-mail e senha.";
    botao.disabled = false;
    botao.textContent = "Entrar";
    return;
  }
  window.location.replace("dashboard.html");
});
