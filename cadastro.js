const formProduto = document.getElementById("form_produto");

formProduto.addEventListener("submit", async function (event) {
  event.preventDefault();
  const botao = formProduto.querySelector('button[type="submit"]');

  const produto = {
    nome: document.getElementById("nome").value.trim(),
    quantidade: Number(document.getElementById("quantidade").value || 0),
    quantidade_minima: Number(document.getElementById("qnt_minima").value || 0),
    preco: Number(document.getElementById("preco").value || 0),
    fornecedor: document.getElementById("fornecedor").value.trim(),
  };

  if (!produto.nome) return avisar("Informe o nome do produto.", "erro");
  if ([produto.quantidade, produto.quantidade_minima, produto.preco].some((n) => n < 0))
    return avisar("Quantidades e preço não podem ser negativos.", "erro");

  botao.disabled = true;
  const { error } = await supabaseClient.from("produtos").insert([produto]);

  if (error) {
    console.error("Erro ao cadastrar:", error);
    avisar("Não foi possível cadastrar o produto.", "erro");
    botao.disabled = false;
    return;
  }
  avisar("Produto cadastrado com sucesso!");
  setTimeout(() => window.location.replace("dashboard.html"), 700);
});
