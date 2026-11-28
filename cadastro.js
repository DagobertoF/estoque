// =====================================================================
// cadastro.js — página de cadastro de produto (form_prod.html)
//
// O produto agora é criado pela função criar_produto() do banco. Ela cria
// o produto E registra o estoque inicial como uma entrada ("Estoque
// inicial"), na mesma transação. A empresa é definida pelo banco a partir
// de quem está logado: o navegador não escolhe empresa.
// =====================================================================

const formProduto = document.getElementById("form_produto");

async function cadastrarProduto(evento) {
  evento.preventDefault();

  const botao = formProduto.querySelector('button[type="submit"]');

  const nome = document.getElementById("nome").value.trim();
  const quantidade = lerNumero(document.getElementById("quantidade").value);
  const minima = lerNumero(document.getElementById("qnt_minima").value);
  const preco = lerNumero(document.getElementById("preco").value);
  const fornecedor = document.getElementById("fornecedor").value.trim();

  if (nome.length === 0 || nome.length > 120) {
    alert("Informe um nome de 1 a 120 caracteres.");
    return;
  }
  if (!Number.isInteger(quantidade) || quantidade < 0) {
    alert("A quantidade deve ser um número inteiro, zero ou maior.");
    return;
  }
  if (!Number.isInteger(minima) || minima < 0) {
    alert("A quantidade mínima deve ser um número inteiro, zero ou maior.");
    return;
  }
  if (!Number.isFinite(preco) || preco < 0) {
    alert("O preço deve ser um número, zero ou maior.");
    return;
  }
  if (fornecedor.length > 120) {
    alert("O fornecedor pode ter no máximo 120 caracteres.");
    return;
  }

  botao.disabled = true;
  botao.textContent = "Cadastrando...";

  const { error } = await supabaseClient.rpc("criar_produto", {
    p_nome: nome,
    p_quantidade: quantidade,
    p_quantidade_minima: minima,
    p_preco: preco,
    p_fornecedor: fornecedor || null,
  });

  if (error) {
    console.error("Erro ao cadastrar:", error);
    alert("Não foi possível cadastrar o produto: " + mensagemDeErro(error));
    botao.disabled = false;
    botao.textContent = "Cadastrar";
    return;
  }

  window.location.href = "dashboard.html";
}

async function iniciar() {
  const sessao = await exigirLogin();
  if (!sessao) return;

  formProduto.addEventListener("submit", cadastrarProduto);
}

iniciar();
