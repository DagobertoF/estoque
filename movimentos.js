// Entradas e saídas usam a mesma lógica; o tipo vem de <body data-tipo="entrada|saida">.
const TIPOS = {
  entrada: { tabela: "entradas", coluna: "data_entrada", rpc: "registrar_entrada", rotulo: "Entrada", vazio: "Nenhuma entrada registrada." },
  saida: { tabela: "saidas", coluna: "data_saida", rpc: "registrar_saida", rotulo: "Saída", vazio: "Nenhuma saída registrada." },
};
const cfg = TIPOS[document.body.dataset.tipo];
const produtoSelect = document.getElementById("produto");
const inputQuantidade = document.getElementById("quantidade");
const formMovimento = document.getElementById("form_movimento");
const listaMovimentos = document.getElementById("lista_movimentos");

async function carregarProdutos() {
  const { data, error } = await supabaseClient.from("produtos").select("id, nome").order("nome");
  if (error) {
    console.error("Erro ao carregar produtos:", error);
    return avisar("Não foi possível carregar os produtos.", "erro");
  }
  produtoSelect.replaceChildren(new Option("Selecione um produto", ""));
  data.forEach((p) => produtoSelect.appendChild(new Option(p.nome, p.id)));
}

async function carregarHistorico() {
  const { data, error } = await supabaseClient
    .from(cfg.tabela).select(`id, quantidade, ${cfg.coluna}, produtos(nome)`)
    .order(cfg.coluna, { ascending: false });

  if (error) {
    console.error("Erro ao carregar histórico:", error);
    listaMovimentos.innerHTML = '<tr><td class="vazio" colspan="3">Erro ao carregar histórico.</td></tr>';
    return;
  }
  if (data.length === 0) {
    listaMovimentos.innerHTML = `<tr><td class="vazio" colspan="3">${cfg.vazio}</td></tr>`;
    return;
  }
  listaMovimentos.innerHTML = data.map((m) => `<tr>
    <td>${escaparHTML(m.produtos?.nome ?? "Produto removido")}</td>
    <td>${Number(m.quantidade)}</td>
    <td>${new Date(m[cfg.coluna]).toLocaleString("pt-BR")}</td></tr>`).join("");
}

formMovimento.addEventListener("submit", async function (event) {
  event.preventDefault();
  const idProduto = produtoSelect.value;
  const quantidade = Number(inputQuantidade.value);
  const botao = formMovimento.querySelector('button[type="submit"]');

  if (!idProduto) return avisar("Selecione um produto.", "erro");
  if (!Number.isInteger(quantidade) || quantidade <= 0)
    return avisar("Digite uma quantidade inteira maior que zero.", "erro");

  botao.disabled = true;
  const { error } = await supabaseClient.rpc(cfg.rpc, { p_produto_id: Number(idProduto), p_quantidade: quantidade });
  botao.disabled = false;

  if (error) {
    console.error("Erro ao registrar:", error);
    return avisar("Não foi possível registrar: " + error.message, "erro");
  }
  avisar(cfg.rotulo + " registrada com sucesso!");
  formMovimento.reset();
  await carregarHistorico();
});

carregarProdutos();
carregarHistorico();
