// =====================================================================
// dashboard.js — página de produtos (com fotos)
//
//  • Estoque NUNCA é alterado direto na tabela: + e − chamam
//    registrar_entrada / registrar_saida; o ajuste manual chama
//    ajustar_estoque (com motivo). Tudo fica registrado no histórico.
//  • "Excluir" é exclusão lógica (ativo = false): o histórico é mantido.
//  • Linhas montadas com textContent/addEventListener (sem innerHTML).
//  • A pesquisa filtra a lista já carregada.
//  • NOVO: miniatura na lista; na edição dá para trocar ou remover a foto.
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

const campoFoto = document.getElementById("editar_foto");
const previaFoto = document.getElementById("editar_foto_previa");
const botaoSalvarFoto = document.getElementById("btn_salvar_foto");
const botaoRemoverFoto = document.getElementById("btn_remover_foto");

let produtos = [];
let linksDasMiniaturas = new Map(); // caminho da miniatura -> link temporário
let produtoEmEdicao = null;
let operacaoEmAndamento = false; // evita clique duplo enquanto aguarda o banco
let previaTemporaria = null; // link local da foto escolhida (ainda não enviada)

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
  celula.colSpan = 8;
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

// Miniatura (ou imagem padrão se não houver foto / se o link falhar).
function criarCelulaDeFoto(produto) {
  const celula = document.createElement("td");
  const imagem = document.createElement("img");

  imagem.className = "foto-produto";
  imagem.alt = "Foto de " + produto.nome;
  imagem.width = 48;
  imagem.height = 48;
  imagem.loading = "lazy";

  const link = produto.imagem_path
    ? linksDasMiniaturas.get(caminhoDaMiniatura(produto.imagem_path))
    : null;

  imagem.src = link || IMAGEM_PLACEHOLDER;

  // Se o link expirou ou o arquivo não existe, cai na imagem padrão
  // (uma vez só, para não entrar em laço).
  imagem.addEventListener(
    "error",
    function () {
      imagem.src = IMAGEM_PLACEHOLDER;
    },
    { once: true },
  );

  celula.appendChild(imagem);
  return celula;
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
    criarCelulaDeFoto(produto),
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
    .select("id, nome, quantidade, quantidade_minima, preco, fornecedor, imagem_path")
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

  // Mostra a lista já (com imagem padrão) e só depois pede os links das
  // miniaturas, para a tela não esperar por eles.
  renderizarProdutos();

  const caminhos = produtos
    .filter((produto) => produto.imagem_path)
    .map((produto) => caminhoDaMiniatura(produto.imagem_path));

  if (caminhos.length > 0) {
    linksDasMiniaturas = await obterLinksDasImagens(caminhos);
    renderizarProdutos();
  }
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
// Excluir (exclusão lógica; a foto fica guardada junto do produto)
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

function liberarPreviaTemporaria() {
  if (previaTemporaria) {
    URL.revokeObjectURL(previaTemporaria);
    previaTemporaria = null;
  }
}

// Mostra na janela a foto ATUAL do produto (ou a imagem padrão).
async function mostrarFotoAtual(produto) {
  previaFoto.src = IMAGEM_PLACEHOLDER;
  botaoRemoverFoto.hidden = !produto.imagem_path;

  if (!produto.imagem_path) return;

  const links = await obterLinksDasImagens([produto.imagem_path]);
  const link = links.get(produto.imagem_path);

  // Só atualiza se a janela ainda for do mesmo produto.
  if (link && produtoEmEdicao && produtoEmEdicao.id === produto.id) {
    previaFoto.src = link;
  }
}

function abrirEdicao(produto) {
  produtoEmEdicao = produto;

  campoNome.value = produto.nome;
  campoMinima.value = produto.quantidade_minima;
  campoPreco.value = produto.preco;
  campoFornecedor.value = produto.fornecedor || "";

  campoQuantidadeAtual.value = produto.quantidade;
  campoNovaQuantidade.value = "";
  campoMotivo.value = "";

  campoFoto.value = "";
  liberarPreviaTemporaria();
  mostrarFotoAtual(produto);

  formEdicao.style.display = "block";
  campoNome.focus();
}

function fecharEdicao() {
  formEdicao.style.display = "none";
  produtoEmEdicao = null;
  campoFoto.value = "";
  liberarPreviaTemporaria();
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
// Foto do produto: trocar e remover
// ---------------------------------------------------------------------

// Ao escolher um arquivo: valida e mostra a pré-visualização (nada é enviado ainda).
function aoEscolherFoto() {
  const arquivo = campoFoto.files[0];

  liberarPreviaTemporaria();

  if (!arquivo) {
    if (produtoEmEdicao) mostrarFotoAtual(produtoEmEdicao);
    return;
  }

  try {
    validarArquivoDeImagem(arquivo);
  } catch (erro) {
    alert(erro.message);
    campoFoto.value = "";
    if (produtoEmEdicao) mostrarFotoAtual(produtoEmEdicao);
    return;
  }

  previaTemporaria = URL.createObjectURL(arquivo);
  previaFoto.src = previaTemporaria;
}

// Ordem das etapas (para nunca deixar arquivo órfão nem produto sem foto):
//  1) reduz a imagem (se for inválida, nada mais acontece);
//  2) envia a nova foto e a miniatura;
//  3) grava o novo caminho no produto (se falhar, apaga o que enviou);
//  4) só então apaga a foto antiga.
async function salvarFoto() {
  if (!produtoEmEdicao || operacaoEmAndamento) return;

  const arquivo = campoFoto.files[0];

  if (!arquivo) {
    alert("Escolha uma foto primeiro.");
    return;
  }

  const produto = produtoEmEdicao;
  const caminhoAntigo = produto.imagem_path;

  operacaoEmAndamento = true;
  botaoSalvarFoto.disabled = true;

  try {
    const imagens = await prepararImagens(arquivo);
    const empresaId = await obterEmpresaId();
    const caminhoNovo = await enviarImagem(empresaId, produto.id, imagens);

    try {
      await salvarCaminhoDaImagem(produto.id, caminhoNovo);
    } catch (erro) {
      await apagarImagens(caminhoNovo);
      throw erro;
    }
  } catch (erro) {
    console.error("Erro ao salvar a foto:", erro);
    alert("Não foi possível salvar a foto: " + mensagemDeErro(erro));
    return;
  } finally {
    operacaoEmAndamento = false;
    botaoSalvarFoto.disabled = false;
  }

  if (caminhoAntigo) {
    await apagarImagens(caminhoAntigo);
  }

  alert("Foto atualizada com sucesso!");
  fecharEdicao();
  await carregarProdutos();
}

async function removerFoto() {
  if (!produtoEmEdicao || !produtoEmEdicao.imagem_path || operacaoEmAndamento) {
    return;
  }

  if (!confirm("Remover a foto deste produto?")) return;

  const produto = produtoEmEdicao;

  operacaoEmAndamento = true;
  botaoRemoverFoto.disabled = true;

  try {
    // Primeiro desvincula no banco; só depois apaga os arquivos.
    await salvarCaminhoDaImagem(produto.id, null);
  } catch (erro) {
    console.error("Erro ao remover a foto:", erro);
    alert("Não foi possível remover a foto: " + mensagemDeErro(erro));
    return;
  } finally {
    operacaoEmAndamento = false;
    botaoRemoverFoto.disabled = false;
  }

  await apagarImagens(produto.imagem_path);

  alert("Foto removida.");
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
campoFoto.addEventListener("change", aoEscolherFoto);
botaoSalvarFoto.addEventListener("click", salvarFoto);
botaoRemoverFoto.addEventListener("click", removerFoto);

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
