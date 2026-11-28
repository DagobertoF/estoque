// =====================================================================
// imagens.js — fotos dos produtos (Supabase Storage)
//
// Carregue DEPOIS de supabase-client.js e ANTES do script da página.
//
// Como funciona, em resumo:
//  1) A foto escolhida é REDUZIDA no próprio aparelho (canvas): uma versão
//     de até 900 px e uma miniatura de até 160 px, ambas em JPEG. Uma foto
//     de celular de 5 MB vira ~150 KB: sobe rápido e gasta pouca internet.
//  2) Cada versão vai para o bucket PRIVADO "produtos-imagens", em
//        <empresa_id>/<produto_id>/<uuid>.jpg          (foto)
//        <empresa_id>/<produto_id>/<uuid>_thumb.jpg    (miniatura)
//     O uuid garante nome único: uma foto NUNCA sobrescreve outra.
//  3) No banco (produtos.imagem_path) guardamos só o caminho da foto.
//  4) Para EXIBIR, pedimos links temporários (1 hora) ao Supabase, porque
//     o bucket é privado: não existe link público para as fotos.
// =====================================================================

const IMAGENS_BUCKET = "produtos-imagens";
const IMAGEM_PLACEHOLDER = "sem-imagem.svg";
const IMAGEM_TIPOS_ACEITOS = ["image/jpeg", "image/png", "image/webp"];
const IMAGEM_ENTRADA_MAXIMA = 15 * 1024 * 1024; // foto original escolhida
const IMAGEM_SAIDA_MAXIMA = 2 * 1024 * 1024; // limite do servidor (bucket)
const IMAGEM_VALIDADE_DO_LINK = 3600; // segundos

let empresaIdEmCache = null;
const cacheDeLinks = new Map(); // caminho -> { url, expira }

// ---------------------------------------------------------------------
// Validação
// ---------------------------------------------------------------------

// Lança um erro com mensagem legível se o arquivo não servir.
function validarArquivoDeImagem(arquivo) {
  if (!arquivo) {
    throw new Error("Nenhuma imagem selecionada.");
  }
  if (!IMAGEM_TIPOS_ACEITOS.includes(arquivo.type)) {
    throw new Error("Formato não aceito. Use uma imagem JPG, PNG ou WebP.");
  }
  if (arquivo.size > IMAGEM_ENTRADA_MAXIMA) {
    throw new Error("A imagem é muito grande (máximo de 15 MB).");
  }
}

// ---------------------------------------------------------------------
// Redução da imagem no aparelho
// ---------------------------------------------------------------------

async function carregarImagemParaCanvas(arquivo) {
  // createImageBitmap respeita a orientação da foto (celular de lado).
  if (window.createImageBitmap) {
    try {
      return await createImageBitmap(arquivo, { imageOrientation: "from-image" });
    } catch (erro) {
      // segue para o método antigo abaixo
    }
  }

  return await new Promise(function (resolve, reject) {
    const link = URL.createObjectURL(arquivo);
    const imagem = new Image();

    imagem.onload = function () {
      URL.revokeObjectURL(link);
      resolve(imagem);
    };
    imagem.onerror = function () {
      URL.revokeObjectURL(link);
      reject(new Error("Não foi possível ler esta imagem."));
    };
    imagem.src = link;
  });
}

async function reduzirImagem(arquivo, ladoMaximo, qualidade) {
  const origem = await carregarImagemParaCanvas(arquivo);
  const largura = origem.naturalWidth || origem.width;
  const altura = origem.naturalHeight || origem.height;

  if (!largura || !altura) {
    throw new Error("Não foi possível ler esta imagem.");
  }

  // Nunca aumenta: se a foto já é menor que o limite, mantém o tamanho.
  const escala = Math.min(1, ladoMaximo / Math.max(largura, altura));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(largura * escala));
  canvas.height = Math.max(1, Math.round(altura * escala));

  const contexto = canvas.getContext("2d");
  // Fundo branco: PNG com transparência não vira preto ao virar JPEG.
  contexto.fillStyle = "#ffffff";
  contexto.fillRect(0, 0, canvas.width, canvas.height);
  contexto.drawImage(origem, 0, 0, canvas.width, canvas.height);

  if (origem.close) origem.close();

  return await new Promise(function (resolve, reject) {
    canvas.toBlob(
      function (blob) {
        if (blob) resolve(blob);
        else reject(new Error("Não foi possível processar a imagem."));
      },
      "image/jpeg",
      qualidade,
    );
  });
}

// Devolve { completa, miniatura } (dois Blobs JPEG).
async function prepararImagens(arquivo) {
  validarArquivoDeImagem(arquivo);

  const completa = await reduzirImagem(arquivo, 900, 0.82);
  const miniatura = await reduzirImagem(arquivo, 160, 0.75);

  if (completa.size > IMAGEM_SAIDA_MAXIMA) {
    throw new Error("A imagem continua grande demais. Escolha outra foto.");
  }

  return { completa: completa, miniatura: miniatura };
}

// ---------------------------------------------------------------------
// Caminhos e empresa
// ---------------------------------------------------------------------

function gerarUuid() {
  if (window.crypto && window.crypto.randomUUID) {
    return window.crypto.randomUUID();
  }

  const bytes = new Uint8Array(16);
  window.crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function novoCaminhoDeImagem(empresaId, produtoId) {
  return empresaId + "/" + produtoId + "/" + gerarUuid() + ".jpg";
}

function caminhoDaMiniatura(caminho) {
  return caminho.replace(/\.jpg$/, "_thumb.jpg");
}

// O id da empresa vem do banco (função minha_empresa), não do navegador.
async function obterEmpresaId() {
  if (empresaIdEmCache) return empresaIdEmCache;

  const { data, error } = await supabaseClient.rpc("minha_empresa");
  const linha = Array.isArray(data) ? data[0] : data;

  if (error || !linha) {
    throw new Error(
      error ? mensagemDeErro(error) : "Empresa não encontrada para este usuário.",
    );
  }

  empresaIdEmCache = linha.id;
  return empresaIdEmCache;
}

// ---------------------------------------------------------------------
// Enviar, apagar e vincular ao produto
// ---------------------------------------------------------------------

// Envia a foto e a miniatura. Devolve o caminho da foto.
// Se a miniatura falhar, apaga a foto: nada de arquivo pela metade.
async function enviarImagem(empresaId, produtoId, imagens) {
  const caminho = novoCaminhoDeImagem(empresaId, produtoId);
  const armazenamento = supabaseClient.storage.from(IMAGENS_BUCKET);
  const opcoes = {
    contentType: "image/jpeg",
    upsert: false, // nunca sobrescreve um arquivo existente
    cacheControl: "3600",
  };

  const foto = await armazenamento.upload(caminho, imagens.completa, opcoes);
  if (foto.error) {
    throw new Error(mensagemDeErro(foto.error));
  }

  const miniatura = await armazenamento.upload(
    caminhoDaMiniatura(caminho),
    imagens.miniatura,
    opcoes,
  );
  if (miniatura.error) {
    await apagarImagens(caminho);
    throw new Error(mensagemDeErro(miniatura.error));
  }

  return caminho;
}

// Apaga a foto e a miniatura. Devolve true/false (não lança erro).
async function apagarImagens(caminho) {
  if (!caminho) return true;

  const { error } = await supabaseClient.storage
    .from(IMAGENS_BUCKET)
    .remove([caminho, caminhoDaMiniatura(caminho)]);

  cacheDeLinks.delete(caminho);
  cacheDeLinks.delete(caminhoDaMiniatura(caminho));

  if (error) {
    console.warn("Não foi possível apagar a imagem antiga:", error);
    return false;
  }

  return true;
}

// Grava (ou limpa, com null) o caminho da imagem no produto.
async function salvarCaminhoDaImagem(produtoId, caminho) {
  const { data, error } = await supabaseClient
    .from("produtos")
    .update({ imagem_path: caminho })
    .eq("id", produtoId)
    .select("id");

  if (error || !data || data.length === 0) {
    throw new Error(
      error ? mensagemDeErro(error) : "Não foi possível vincular a imagem ao produto.",
    );
  }
}

// ---------------------------------------------------------------------
// Exibição: links temporários (o bucket é privado)
// ---------------------------------------------------------------------

// Recebe uma lista de caminhos e devolve um Map caminho -> link.
// Reaproveita links ainda válidos (evita baixar a mesma foto de novo a
// cada clique em + ou −). Se falhar, devolve só o que conseguiu: a tela
// mostra a imagem padrão nos demais.
async function obterLinksDasImagens(caminhos) {
  const agora = Date.now();
  const unicos = Array.from(new Set(caminhos));

  const faltando = unicos.filter(function (caminho) {
    const guardado = cacheDeLinks.get(caminho);
    return !guardado || guardado.expira < agora;
  });

  if (faltando.length > 0) {
    const { data, error } = await supabaseClient.storage
      .from(IMAGENS_BUCKET)
      .createSignedUrls(faltando, IMAGEM_VALIDADE_DO_LINK);

    if (error) {
      console.error("Erro ao gerar links das imagens:", error);
    } else {
      (data || []).forEach(function (item) {
        if (item.signedUrl) {
          cacheDeLinks.set(item.path, {
            url: item.signedUrl,
            // renova 5 minutos antes de vencer
            expira: agora + (IMAGEM_VALIDADE_DO_LINK - 300) * 1000,
          });
        }
      });
    }
  }

  const resultado = new Map();

  unicos.forEach(function (caminho) {
    const guardado = cacheDeLinks.get(caminho);
    if (guardado) resultado.set(caminho, guardado.url);
  });

  return resultado;
}
