// =====================================================================
// entrada.js — página de entradas
// Usa o cliente e as funções de supabase-client.js (não cria cliente aqui).
// =====================================================================

const produtoSelect = document.getElementById("produto");
const quantidadeEntrada = document.getElementById("quantidade_entrada");
const observacaoEntrada = document.getElementById("observacao_entrada");
const formEntrada = document.getElementById("form_entrada");
const listaEntradas = document.getElementById("lista_entradas");

function criarLinhaDeMensagem(texto) {
  const linha = document.createElement("tr");
  const celula = document.createElement("td");
  celula.colSpan = 3;
  celula.textContent = texto;
  linha.appendChild(celula);
  return linha;
}

// Carregar produtos no select (somente os ativos)
async function carregarProdutosEntrada() {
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

// Carregar histórico de entradas
async function carregarEntradas() {
  listaEntradas.replaceChildren(criarLinhaDeMensagem("Carregando entradas..."));

  const { data, error } = await supabaseClient
    .from("entradas")
    .select("id, quantidade, data_entrada, observacao, produtos(nome)")
    .order("data_entrada", { ascending: false });

  if (error) {
    console.error("Erro ao carregar entradas:", error);
    listaEntradas.replaceChildren(
      criarLinhaDeMensagem("Erro ao carregar histórico: " + mensagemDeErro(error)),
    );
    return;
  }

  if (data.length === 0) {
    listaEntradas.replaceChildren(criarLinhaDeMensagem("Nenhuma entrada registrada."));
    return;
  }

  listaEntradas.replaceChildren();

  data.forEach(function (entrada) {
    const linha = document.createElement("tr");

    // Produto (e, se houver, a observação logo abaixo, em letra menor)
    const colunaProduto = document.createElement("td");
    colunaProduto.textContent = entrada.produtos ? entrada.produtos.nome : "—";

    if (entrada.observacao) {
      const observacao = document.createElement("small");
      observacao.textContent = entrada.observacao;
      colunaProduto.append(document.createElement("br"), observacao);
    }

    const colunaQuantidade = document.createElement("td");
    colunaQuantidade.textContent = entrada.quantidade;

    const colunaData = document.createElement("td");
    colunaData.textContent = dataHora(entrada.data_entrada);

    linha.append(colunaProduto, colunaQuantidade, colunaData);
    listaEntradas.appendChild(linha);
  });
}

// Registrar entrada (pela função do banco: valida, atualiza o saldo e
// grava o histórico na mesma transação)
async function registrarEntrada(evento) {
  evento.preventDefault();

  const botao = formEntrada.querySelector('button:not([type="reset"])');
  const idProduto = produtoSelect.value;
  const quantidade = Number(quantidadeEntrada.value);
  const observacao = observacaoEntrada.value.trim();

  if (!idProduto) {
    alert("Selecione um produto.");
    return;
  }

  if (!Number.isInteger(quantidade) || quantidade <= 0) {
    alert("Digite uma quantidade inteira maior que zero.");
    return;
  }

  botao.disabled = true;

  const { error } = await supabaseClient.rpc("registrar_entrada", {
    p_produto_id: Number(idProduto),
    p_quantidade: quantidade,
    p_observacao: observacao || null,
  });

  botao.disabled = false;

  if (error) {
    console.error("Erro ao registrar entrada:", error);
    alert("Não foi possível registrar a entrada: " + mensagemDeErro(error));
    return;
  }

  alert("Entrada registrada com sucesso!");
  formEntrada.reset();
  await carregarEntradas();
}

async function iniciar() {
  const sessao = await exigirLogin();
  if (!sessao) return;

  formEntrada.addEventListener("submit", registrarEntrada);
  await Promise.all([carregarProdutosEntrada(), carregarEntradas()]);
}

iniciar();
