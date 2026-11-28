// =====================================================================
// dashboard.js — página de produtos
//
// Mudanças em relação ao script.js antigo:
//  • Estoque NUNCA é alterado direto na tabela: os botões + e − chamam
//    registrar_entrada / registrar_saida, e o ajuste manual chama
//    ajustar_estoque (com motivo). Tudo fica registrado no histórico.
//  • "Excluir" virou exclusão lógica (ativo = false): o histórico é mantido.
//  • As linhas são montadas com textContent/addEventListener, sem
//    innerHTML nem onclick="" — um nome de produto malicioso não executa.
//  • A pesquisa filtra a lista já carregada (não consulta o banco a cada tecla).
// =====================================================================

const listaProdutos = document.getElementById("lista_produtos");
const campoPesquisa = document.getElementById("pesquisa_produto");

const formEdicao = document.getElementById("form_edicao");
const campoNome = document.getElementById("editar_nome");
const campoMinima = document.getElementById("editar_quantidade_minima");
const campoPreco = document.getElementById("editar_preco");
const campoFornecedor = document.getElementById("editar_fornecedor");
const campoQuantidadeAtual = document.getElementById("editar_quantidade");
const campoNovaQuantidade = document.getElementById("editar_nova_quantidade");
const campoMotivo = document.getElementById("editar_motivo");
const botaoSalvar = document.getElementById("btn_salvar_edicao");
const botaoCancelar = document.getElementById("btn_cancelar_edicao");
const botaoAjustar = document.getElementById("btn_ajustar_estoque");

let produtos = [];
let produtoEmEdicao = null;
let operacaoEmAndamento = false; // evita clique duplo enquanto aguarda o banco

// ---------------------------------------------------------------------
// Montagem da tabela
// ---------------------------------------------------------------------

function criarCelula(texto) {
  const celula = document.createElement("td");
  celula.textContent = texto;
  return celula;
}

function criarLinhaDeMensagem(texto) {
  const linha = document.createElement("tr");
  const celula = criarCelula(texto);
  celula.colSpan = 7;
  linha.appendChild(celula);
  return linha;
}

function criarBotao(texto, classe, rotulo, aoClicar) {
  const botao = document.createElement("button");
  botao.type = "button";
  botao.className = classe;
  botao.textContent = texto;
  botao.setAttribute("aria-label", rotulo);
  botao.addEventListener("click", aoClicar);
  return botao;
}

function criarLinha(produto) {
  const linha = document.createElement("tr");

  if (Number(produto.quantidade) <= Number(produto.quantidade_minima)) {
    linha.classList.add("estoque-critico");
  }

  const colunaQuantidade = document.createElement("td");
  colunaQuantidade.append(
    criarBotao(
      "-",
      "btn-diminuir",
      "Diminuir 1 unidade de " + produto.nome,
      () => movimentoRapido(produto, "registrar_saida", "Ajuste rápido (botão -)"),
    ),
    document.createTextNode(" " + produto.quantidade + " "),
    criarBotao(
      "+",
      "btn-aumentar",
      "Aumentar 1 unidade de " + produto.nome,
      () => movimentoRapido(produto, "registrar_entrada", "Ajuste rápido (botão +)"),
    ),
  );

  const colunaAcoes = document.createElement("td");
  colunaAcoes.append(
    criarBotao("Excluir", "btn-excluir", "Excluir " + produto.nome, () =>
      removerProduto(produto),
    ),
    criarBotao("Editar", "btn-editar", "Editar " + produto.nome, () =>
      abrirEdicao(produto),
    ),
  );

  linha.append(
    criarCelula(produto.id),
    criarCelula(produto.nome),
    colunaQuantidade,
    criarCelula(produto.quantidade_minima),
    criarCelula(moeda(produto.preco)),
    criarCelula(produto.fornecedor || "—"),
    colunaAcoes,
  );

  return linha;
}

function renderizarProdutos() {
  const termo = campoPesquisa.value.trim().toLocaleLowerCase("pt-BR");

  const filtrados = produtos.filter((produto) =>
    produto.nome.toLocaleLowerCase("pt-BR").includes(termo),
  );

  listaProdutos.replaceChildren();

  if (filtrados.length === 0) {
    const texto =
      produtos.length === 0
        ? "Nenhum produto cadastrado."
        : "Nenhum produto encontrado.";
    listaProdutos.appendChild(criarLinhaDeMensagem(texto));
    return;
  }

  filtrados.forEach((produto) => listaProdutos.appendChild(criarLinha(produto)));
}

// ---------------------------------------------------------------------
// Carregar dados
// ---------------------------------------------------------------------

async function carregarProdutos() {
  const { data, error } = await supabaseClient
    .from("produtos")
    .select("id, nome, quantidade, quantidade_minima, preco, fornecedor")
    .eq("ativo", true)
    .order("id", { ascending: true });

  if (error) {
    console.error("Erro ao buscar produtos:", error);
    listaProdutos.replaceChildren(
      criarLinhaDeMensagem(
        "Não foi possível carregar os produtos: " + mensagemDeErro(error),
      ),
    );
    return;
  }

  produtos = data || [];
  renderizarProdutos();
}

// ---------------------------------------------------------------------
// Alterar estoque (+ e −): sempre por função do banco, com registro
// ---------------------------------------------------------------------

async function movimentoRapido(produto, funcao, observacao) {
  if (operacaoEmAndamento) return;
  operacaoEmAndamento = true;

  try {
    const { error } = await supabaseClient.rpc(funcao, {
      p_produto_id: produto.id,
      p_quantidade: 1,
      p_observacao: observacao,
    });

    if (error) {
      console.error("Erro ao atualizar estoque:", error);
      alert("Não foi possível atualizar o estoque: " + mensagemDeErro(error));
    }
  } finally {
    operacaoEmAndamento = false;
  }

  await carregarProdutos();
}

// ---------------------------------------------------------------------
// Excluir (exclusão lógica)
// ---------------------------------------------------------------------

async function removerProduto(produto) {
  if (operacaoEmAndamento) return;

  const confirmar = confirm(
    'Remover "' +
      produto.nome +
      '" da lista de produtos?\n\nO histórico de entradas e saídas será mantido.',
  );

  if (!confirmar) return;

  operacaoEmAndamento = true;

  try {
    // .select("id") devolve as linhas alteradas: se vier vazio, nada foi
    // alterado (por exemplo, falta de permissão) e não podemos dizer "sucesso".
    const { data, error } = await supabaseClient
      .from("produtos")
      .update({ ativo: false })
      .eq("id", produto.id)
      .select("id");

    if (error || !data || data.length === 0) {
      console.error("Erro ao remover produto:", error);
      alert(
        "Não foi possível remover o produto" +
          (error ? ": " + mensagemDeErro(error) : "."),
      );
      return;
    }
  } finally {
    operacaoEmAndamento = false;
  }

  await carregarProdutos();
}

// ---------------------------------------------------------------------
// Janela de edição
// ---------------------------------------------------------------------

function abrirEdicao(produto) {
  produtoEmEdicao = produto;

  campoNome.value = produto.nome;
  campoMinima.value = produto.quantidade_minima;
  campoPreco.value = produto.preco;
  campoFornecedor.value = produto.fornecedor || "";

  campoQuantidadeAtual.value = produto.quantidade;
  campoNovaQuantidade.value = "";
  campoMotivo.value = "";

  formEdicao.style.display = "block";
  campoNome.focus();
}

function fecharEdicao() {
  formEdicao.style.display = "none";
  produtoEmEdicao = null;
}

// Salva só os dados cadastrais. A quantidade NÃO é editada aqui.
async function salvarEdicao() {
  if (!produtoEmEdicao || operacaoEmAndamento) return;

  const nome = campoNome.value.trim();
  const minima = lerNumero(campoMinima.value);
  const preco = lerNumero(campoPreco.value);
  const fornecedor = campoFornecedor.value.trim();

  if (nome.length === 0 || nome.length > 120) {
    alert("Informe um nome de 1 a 120 caracteres.");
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

  operacaoEmAndamento = true;
  botaoSalvar.disabled = true;

  try {
    const { data, error } = await supabaseClient
      .from("produtos")
      .update({
        nome: nome,
        quantidade_minima: minima,
        preco: preco,
        fornecedor: fornecedor || null,
      })
      .eq("id", produtoEmEdicao.id)
      .select("id");

    if (error || !data || data.length === 0) {
      console.error("Erro ao atualizar produto:", error);
      alert(
        "Não foi possível salvar as alterações" +
          (error ? ": " + mensagemDeErro(error) : "."),
      );
      return;
    }
  } finally {
    operacaoEmAndamento = false;
    botaoSalvar.disabled = false;
  }

  fecharEdicao();
  await carregarProdutos();
}

// Ajuste manual de estoque (contagem, perda, correção): exige motivo.
async function aplicarAjuste() {
  if (!produtoEmEdicao || operacaoEmAndamento) return;

  const textoQuantidade = campoNovaQuantidade.value.trim();
  const motivo = campoMotivo.value.trim();

  if (textoQuantidade === "") {
    alert("Informe a nova quantidade em estoque.");
    return;
  }

  const novaQuantidade = Number(textoQuantidade);

  if (!Number.isInteger(novaQuantidade) || novaQuantidade < 0) {
    alert("A nova quantidade deve ser um número inteiro, zero ou maior.");
    return;
  }
  if (novaQuantidade === Number(produtoEmEdicao.quantidade)) {
    alert("A nova quantidade é igual à quantidade atual.");
    return;
  }
  if (motivo.length < 5) {
    alert("Informe o motivo do ajuste (mínimo de 5 caracteres).");
    return;
  }

  operacaoEmAndamento = true;
  botaoAjustar.disabled = true;

  try {
    const { error } = await supabaseClient.rpc("ajustar_estoque", {
      p_produto_id: produtoEmEdicao.id,
      p_nova_quantidade: novaQuantidade,
      p_motivo: motivo,
    });

    if (error) {
      console.error("Erro ao ajustar estoque:", error);
      alert("Não foi possível ajustar o estoque: " + mensagemDeErro(error));
      return;
    }
  } finally {
    operacaoEmAndamento = false;
    botaoAjustar.disabled = false;
  }

  alert("Estoque ajustado com sucesso!");
  fecharEdicao();
  await carregarProdutos();
}

// ---------------------------------------------------------------------
// Eventos
// ---------------------------------------------------------------------

// O formulário tem botões dentro dele: sem preventDefault a página
// recarregava ao clicar em Salvar (o fetch podia ser cancelado no meio).
formEdicao.addEventListener("submit", function (evento) {
  evento.preventDefault();
  salvarEdicao();
});

botaoCancelar.addEventListener("click", fecharEdicao);
botaoAjustar.addEventListener("click", aplicarAjuste);

// Enter nos campos do ajuste aplica o AJUSTE (e não salva os dados cadastrais).
[campoNovaQuantidade, campoMotivo].forEach(function (campo) {
  campo.addEventListener("keydown", function (evento) {
    if (evento.key === "Enter") {
      evento.preventDefault();
      aplicarAjuste();
    }
  });
});

document.addEventListener("keydown", function (evento) {
  if (evento.key === "Escape" && produtoEmEdicao) {
    fecharEdicao();
  }
});

campoPesquisa.addEventListener("input", debounce(renderizarProdutos, 200));

// ---------------------------------------------------------------------
// Início
// ---------------------------------------------------------------------

async function iniciar() {
  const sessao = await exigirLogin();
  if (!sessao) return;

  listaProdutos.replaceChildren(criarLinhaDeMensagem("Carregando produtos..."));
  await carregarProdutos();
}

iniciar();
