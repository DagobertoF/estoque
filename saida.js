// =====================================================================
// saida.js — página de saídas
// Usa o cliente e as funções de supabase-client.js (não cria cliente aqui).
// =====================================================================

const produtoSelect = document.getElementById("produto");
const quantidadeSaida = document.getElementById("quantidade_saida");
const observacaoSaida = document.getElementById("observacao_saida");
const formSaida = document.getElementById("form_saida");
const listaSaidas = document.getElementById("lista_saidas");

function criarLinhaDeMensagem(texto) {
  const linha = document.createElement("tr");
  const celula = document.createElement("td");
  celula.colSpan = 3;
  celula.textContent = texto;
  linha.appendChild(celula);
  return linha;
}

// Carregar os produtos no select (somente os ativos)
async function carregarProdutosSaida() {
  const { data, error } = await supabaseClient
    .from("produtos")
    .select("id, nome")
    .eq("ativo", true)
    .order("nome");

  if (error) {
    console.error("Erro ao carregar produtos:", error);
    alert("Não foi possível carregar os produtos: " + mensagemDeErro(error));
    return;
  }

  produtoSelect.replaceChildren(new Option("Selecione um produto", ""));

  data.forEach(function (produto) {
    produtoSelect.appendChild(new Option(produto.nome, produto.id));
  });
}

// Carregar o histórico de saídas
async function carregarSaidas() {
  listaSaidas.replaceChildren(criarLinhaDeMensagem("Carregando saídas..."));

  const { data, error } = await supabaseClient
    .from("saidas")
    .select("id, quantidade, data_saida, observacao, produtos(nome)")
    .order("data_saida", { ascending: false });

  if (error) {
    console.error("Erro ao carregar saídas:", error);
    listaSaidas.replaceChildren(
      criarLinhaDeMensagem("Erro ao carregar histórico: " + mensagemDeErro(error)),
    );
    return;
  }

  if (data.length === 0) {
    listaSaidas.replaceChildren(criarLinhaDeMensagem("Nenhuma saída registrada."));
    return;
  }

  listaSaidas.replaceChildren();

  data.forEach(function (saida) {
    const linha = document.createElement("tr");

    // Produto (e, se houver, a observação logo abaixo, em letra menor)
    const colunaProduto = document.createElement("td");
    colunaProduto.textContent = saida.produtos ? saida.produtos.nome : "—";

    if (saida.observacao) {
      const observacao = document.createElement("small");
      observacao.textContent = saida.observacao;
      colunaProduto.append(document.createElement("br"), observacao);
    }

    const colunaQuantidade = document.createElement("td");
    colunaQuantidade.textContent = saida.quantidade;

    const colunaData = document.createElement("td");
    colunaData.textContent = dataHora(saida.data_saida);

    linha.append(colunaProduto, colunaQuantidade, colunaData);
    listaSaidas.appendChild(linha);
  });
}

// Registrar uma saída (a função do banco recusa se o estoque for insuficiente)
async function registrarSaida(evento) {
  evento.preventDefault();

  const botao = formSaida.querySelector('button:not([type="reset"])');
  const idProduto = produtoSelect.value;
  const quantidade = Number(quantidadeSaida.value);
  const observacao = observacaoSaida.value.trim();

  if (!idProduto) {
    alert("Selecione um produto.");
    return;
  }

  if (!Number.isInteger(quantidade) || quantidade <= 0) {
    alert("Digite uma quantidade inteira maior que zero.");
    return;
  }

  botao.disabled = true;

  const { error } = await supabaseClient.rpc("registrar_saida", {
    p_produto_id: Number(idProduto),
    p_quantidade: quantidade,
    p_observacao: observacao || null,
  });

  botao.disabled = false;

  if (error) {
    console.error("Erro ao registrar saída:", error);
    alert("Não foi possível registrar a saída: " + mensagemDeErro(error));
    return;
  }

  alert("Saída registrada com sucesso!");
  formSaida.reset();
  await carregarSaidas();
}

async function iniciar() {
  const sessao = await exigirLogin();
  if (!sessao) return;

  formSaida.addEventListener("submit", registrarSaida);
  await Promise.all([carregarProdutosSaida(), carregarSaidas()]);
}

iniciar();
