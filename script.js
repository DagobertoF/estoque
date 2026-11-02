// Página de produtos (dashboard)
const lista = document.getElementById("lista_produtos");
const pesquisa = document.getElementById("pesquisa_produto");
const modal = document.getElementById("modal_edicao");
const formEdicao = document.getElementById("form_edicao");
let produtos = [];
let produtoEmEdicao = null;

async function carregarProdutos() {
  const { data, error } = await supabaseClient.from("produtos").select("*").order("id", { ascending: true });
  if (error) {
    console.error("Erro ao buscar produtos:", error);
    lista.innerHTML = '<tr><td class="vazio" colspan="7">Erro ao carregar os produtos.</td></tr>';
    avisar("Não foi possível carregar os produtos.", "erro");
    return;
  }
  produtos = data || [];
  renderizar();
}

function renderizar() {
  const texto = pesquisa.value.trim().toLocaleLowerCase("pt-BR");
  const filtrados = produtos.filter((p) => String(p.nome || "").toLocaleLowerCase("pt-BR").includes(texto));

  if (filtrados.length === 0) {
    lista.innerHTML = '<tr><td class="vazio" colspan="7">Nenhum produto encontrado.</td></tr>';
    return;
  }
  lista.innerHTML = filtrados.map((p) => {
    const baixo = Number(p.quantidade) <= Number(p.quantidade_minima);
    return `<tr class="${baixo ? "critico" : ""}">
      <td>${p.id}</td>
      <td>${escaparHTML(p.nome)}</td>
      <td><span class="qtd">
        <button type="button" data-acao="diminuir" data-id="${p.id}" aria-label="Diminuir quantidade">−</button>
        <span>${Number(p.quantidade)}</span>
        <button type="button" data-acao="aumentar" data-id="${p.id}" aria-label="Aumentar quantidade">+</button>
      </span> ${baixo ? '<span class="status baixo">Baixo</span>' : ""}</td>
      <td>${Number(p.quantidade_minima)}</td>
      <td>${moeda(p.preco)}</td>
      <td>${escaparHTML(p.fornecedor || "—")}</td>
      <td class="acoes">
        <button type="button" class="btn btn-sec btn-mini" data-acao="editar" data-id="${p.id}">Editar</button>
        <button type="button" class="btn btn-perigo btn-mini" data-acao="excluir" data-id="${p.id}">Excluir</button>
      </td></tr>`;
  }).join("");
}

async function alterarQuantidade(id, delta) {
  const produto = produtos.find((p) => p.id === id);
  if (!produto) return;
  const nova = Math.max(0, Number(produto.quantidade) + delta);
  if (nova === Number(produto.quantidade)) return;
  const { error } = await supabaseClient.from("produtos").update({ quantidade: nova }).eq("id", id);
  if (error) {
    console.error("Erro ao atualizar quantidade:", error);
    avisar("Não foi possível atualizar a quantidade.", "erro");
    return;
  }
  await carregarProdutos();
}

async function excluirProduto(id) {
  if (!confirm("Tem certeza que deseja excluir este produto?")) return;
  const { error } = await supabaseClient.from("produtos").delete().eq("id", id);
  if (error) {
    console.error("Erro ao excluir produto:", error);
    avisar("Não foi possível excluir o produto (ele pode ter entradas ou saídas registradas).", "erro");
    return;
  }
  avisar("Produto excluído com sucesso.");
  await carregarProdutos();
}

function abrirEdicao(id) {
  const p = produtos.find((item) => item.id === id);
  if (!p) return;
  produtoEmEdicao = id;
  document.getElementById("editar_nome").value = p.nome ?? "";
  document.getElementById("editar_quantidade").value = p.quantidade ?? 0;
  document.getElementById("editar_quantidade_minima").value = p.quantidade_minima ?? 0;
  document.getElementById("editar_preco").value = p.preco ?? 0;
  document.getElementById("editar_fornecedor").value = p.fornecedor ?? "";
  modal.classList.add("aberto");
  document.getElementById("editar_nome").focus();
}

function fecharEdicao() {
  modal.classList.remove("aberto");
  produtoEmEdicao = null;
}

lista.addEventListener("click", (event) => {
  const botao = event.target.closest("button[data-acao]");
  if (!botao) return;
  const id = Number(botao.dataset.id);
  const acoes = {
    aumentar: () => alterarQuantidade(id, 1),
    diminuir: () => alterarQuantidade(id, -1),
    editar: () => abrirEdicao(id),
    excluir: () => excluirProduto(id),
  };
  acoes[botao.dataset.acao]?.();
});

formEdicao.addEventListener("submit", async (event) => {
  event.preventDefault();
  const nome = document.getElementById("editar_nome").value.trim();
  const quantidade = Number(document.getElementById("editar_quantidade").value);
  const quantidadeMinima = Number(document.getElementById("editar_quantidade_minima").value);
  const preco = Number(document.getElementById("editar_preco").value);

  if (!nome) return avisar("Informe o nome do produto.", "erro");
  if ([quantidade, quantidadeMinima, preco].some((n) => Number.isNaN(n) || n < 0))
    return avisar("Quantidades e preço não podem ser negativos.", "erro");

  const { error } = await supabaseClient.from("produtos").update({
    nome, quantidade, quantidade_minima: quantidadeMinima, preco,
    fornecedor: document.getElementById("editar_fornecedor").value.trim(),
  }).eq("id", produtoEmEdicao);

  if (error) {
    console.error("Erro ao atualizar produto:", error);
    return avisar("Erro ao atualizar o produto.", "erro");
  }
  fecharEdicao();
  avisar("Produto atualizado.");
  await carregarProdutos();
});

document.getElementById("btn_cancelar_edicao").addEventListener("click", fecharEdicao);
modal.addEventListener("click", (event) => { if (event.target === modal) fecharEdicao(); });
document.addEventListener("keydown", (event) => { if (event.key === "Escape") fecharEdicao(); });
pesquisa.addEventListener("input", renderizar);

carregarProdutos();
