const fs = require("fs");
const path = require("path");
const PDFParser = require("pdf2json");

const pastaManuais = path.join(__dirname, "manuais");
const pastaTextos = path.join(pastaManuais, "textos");

const TITULOS = [
  // Português
  "INTRODUÇÃO",
  "OBJETIVO DO JOGO",
  "COMPONENTES",
  "CONCEITOS BÁSICOS",
  "PREPARAÇÃO",
  "CONFIGURAÇÃO",
  "VENCENDO A PARTIDA",
  "COMO JOGAR",
  "TURNO DO JOGADOR",
  "RODADA",
  "AÇÕES",
  "EVENTOS",
  "CARTAS E PODERES",
  "PONTUAÇÃO",
  "FIM DE JOGO",
  "FINAL DA PARTIDA",
  "MODO SOLO",
  "RESUMO DAS REGRAS",

  // Inglês
  "GAME OVERVIEW",
  "OVERVIEW",
  "INTRODUCTION",
  "OBJECTIVE",
  "GOAL OF THE GAME",
  "GAME COMPONENTS",
  "COMPONENTS",
  "CONTENTS",
  "INITIAL SETUP",
  "SETUP",
  "PREPARATION",
  "PLAYING THE GAME",
  "HOW TO PLAY",
  "GAMEPLAY",
  "TURN STRUCTURE",
  "PLAYER TURN",
  "ACTIONS",
  "BEGINNING A NEW AGE",
  "PLAYING THROUGH AN AGE",
  "THE END OF AN AGE",
  "A NEW AGE DAWNS",
  "END OF THE GAME",
  "GAME END",
  "SCORING",
  "FINAL SCORING",
  "VICTORY",
  "WINNING THE GAME",
  "SOLO MODE",
  "THE CLANS OF ETHNOS",
  "RULES SUMMARY",
  "SUMMARY",
];

// Silencia avisos internos ruidosos do pdf2json
const originalWarn = console.warn;
console.warn = (...args) => {
  const msg = args[0] ? String(args[0]) : "";
  if (msg.includes("TODO: graphic state")) return;
  originalWarn(...args);
};

function decodificarSeguro(texto) {
  try {
    return decodeURIComponent(texto);
  } catch {
    return texto;
  }
}

function extrairTextoOrdenadoPDF(caminhoPdf) {
  return new Promise((resolve, reject) => {
    const pdfParser = new PDFParser();

    pdfParser.on("pdfParser_dataError", (err) => {
      reject(err);
    });

    pdfParser.on("pdfParser_dataReady", (pdfData) => {
      const paginas = pdfData?.Pages || pdfData?.form?.Pages || [];
      const paginasTexto = [];

      for (const page of paginas) {
        const itens = [];

        if (Array.isArray(page.Texts)) {
          for (const textItem of page.Texts) {
            const x = typeof textItem.x === "number" ? textItem.x : 0;
            const y = typeof textItem.y === "number" ? textItem.y : 0;

            let pedaco = "";
            if (Array.isArray(textItem.R)) {
              for (const run of textItem.R) {
                if (run && typeof run.T === "string") {
                  pedaco += decodificarSeguro(run.T);
                }
              }
            }

            const limpo = pedaco.trim();
            if (limpo) {
              itens.push({ x, y, texto: limpo });
            }
          }
        }

        // Ordena de cima para baixo (y) e da esquerda para a direita (x)
        itens.sort((a, b) => {
          const diffY = a.y - b.y;
          if (Math.abs(diffY) > 0.35) return diffY;
          return a.x - b.x;
        });

        // Agrupa itens na mesma linha visual
        const linhas = [];
        let linhaAtual = null;

        for (const item of itens) {
          if (!linhaAtual || Math.abs(item.y - linhaAtual.y) > 0.35) {
            linhaAtual = { y: item.y, partes: [item.texto] };
            linhas.push(linhaAtual);
          } else {
            linhaAtual.partes.push(item.texto);
          }
        }

        const textoPagina = linhas
          .map((l) => l.partes.join(" ").replace(/\s{2,}/g, " ").trim())
          .filter(Boolean)
          .join("\n");

        if (textoPagina) {
          paginasTexto.push(textoPagina);
        }
      }

      resolve(paginasTexto.join("\n\n"));
    });

    pdfParser.loadPDF(caminhoPdf);
  });
}

function limparTextoManual(textoBruto) {
  let limpo = String(textoBruto || "");

  // Junta palavras partidas por hífen no fim da linha (ex: "prepa-\nração" -> "preparação")
  limpo = limpo.replace(/([A-Za-zÀ-ÿ]+)-\s*\n\s*([a-zà-ÿ]+)/g, "$1$2");

  // Junta letras isoladas quebradas antes de palavra (ex: "S etup" -> "Setup")
  limpo = limpo.replace(/\b([A-Za-zÀ-ÿ])\s+([a-zà-ÿ]{2,})\b/g, "$1$2");

  // Remove caracteres de controle não imprimíveis (mantém \n e \r)
  limpo = limpo.replace(/[^\x20-\x7EÀ-ÿ\n\r]/g, " ");

  // Remove linhas inteiras de sumário com longas sequências de pontos e número de página
  limpo = limpo
    .split(/\r?\n/)
    .filter((linha) => !/\.{4,}\s*\d*\s*$/.test(linha.trim()))
    .join("\n");

  // Normaliza espaços horizontais mantendo quebras de linha e separando parágrafos
  limpo = limpo
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  return limpo;
}

function normalizarChave(titulo) {
  return titulo
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

function gerarJsonDeTextoLimpo(textoLimpo) {
  const textoUpper = textoLimpo.toUpperCase();
  const encontrados = [];

  for (const titulo of TITULOS) {
    let pos = textoUpper.indexOf(titulo);
    while (pos !== -1) {
      const contextoDepois = textoLimpo.slice(pos + titulo.length, pos + titulo.length + 25);
      const pareceEntradaSumario = /^\s*\.{2,}|^\s*\d{1,3}\s*$/.test(contextoDepois);

      if (!pareceEntradaSumario) {
        encontrados.push({ titulo, inicio: pos });
        break;
      }

      pos = textoUpper.indexOf(titulo, pos + titulo.length);
    }
  }

  encontrados.sort((a, b) => a.inicio - b.inicio);

  // Evita duplicar posições muito próximas
  const unicos = [];
  for (const item of encontrados) {
    if (!unicos.some((u) => Math.abs(u.inicio - item.inicio) < 15)) {
      unicos.push(item);
    }
  }

  const resultado = {};

  for (let i = 0; i < unicos.length; i++) {
    const atual = unicos[i];
    const proximo = unicos[i + 1];
    const fim = proximo ? proximo.inicio : textoLimpo.length;
    const conteudo = textoLimpo.slice(atual.inicio, fim).trim();

    if (conteudo.length > 25) {
      const chaveBase = normalizarChave(atual.titulo);
      const chaveFinal = resultado[chaveBase]
        ? `${chaveBase}_${i + 1}`
        : chaveBase;
      resultado[chaveFinal] = conteudo;
    }
  }

  if (Object.keys(resultado).length === 0 && textoLimpo.length > 0) {
    resultado.conteudo_completo = textoLimpo;
  }

  return resultado;
}

function precisaAtualizar(caminhoPdf, caminhoJson, forcar) {
  if (forcar) return true;
  if (!fs.existsSync(caminhoJson)) return true;

  const statPdf = fs.statSync(caminhoPdf);
  const statJson = fs.statSync(caminhoJson);

  return statPdf.mtimeMs > statJson.mtimeMs;
}

async function processarArquivoPdf(caminhoPdf, forcar = false) {
  const caminhoAbsoluto = path.resolve(caminhoPdf);
  if (!fs.existsSync(caminhoAbsoluto)) {
    console.log(`❌ PDF não encontrado: ${caminhoAbsoluto}`);
    return;
  }

  const nomeArquivoPdf = path.basename(caminhoAbsoluto);
  const pastaJogo = path.basename(path.dirname(caminhoAbsoluto));
  const nomeBase = nomeArquivoPdf.replace(/\.pdf$/i, "");

  const pastaDestino = path.join(pastaTextos, pastaJogo);
  fs.mkdirSync(pastaDestino, { recursive: true });

  const caminhoTxt = path.join(pastaDestino, `${nomeBase}.txt`);
  const caminhoJson = path.join(pastaDestino, `${nomeBase}.json`);

  if (!precisaAtualizar(caminhoAbsoluto, caminhoJson, forcar)) {
    console.log(`⏭️  Sem alterações [${pastaJogo}/${nomeArquivoPdf}]`);
    return;
  }

  console.log(`🔄 Processando [${pastaJogo}] -> ${nomeArquivoPdf}...`);
  const textoBruto = await extrairTextoOrdenadoPDF(caminhoAbsoluto);
  const textoLimpo = limparTextoManual(textoBruto);
  const jsonEstruturado = gerarJsonDeTextoLimpo(textoLimpo);

  fs.writeFileSync(caminhoTxt, textoLimpo, "utf8");
  fs.writeFileSync(caminhoJson, JSON.stringify(jsonEstruturado, null, 2), "utf8");

  console.log(
    `✅ Gerado [${pastaJogo}/${nomeBase}] (${Object.keys(jsonEstruturado).length} seções)`
  );
}

function listarPdfs(pastaAtual) {
  const encontrados = [];
  if (!fs.existsSync(pastaAtual)) return encontrados;

  const itens = fs.readdirSync(pastaAtual, { withFileTypes: true });
  for (const item of itens) {
    const caminhoCompleto = path.join(pastaAtual, item.name);
    if (item.isDirectory()) {
      if (item.name === "textos" || item.name === "textos-limpos") continue;
      encontrados.push(...listarPdfs(caminhoCompleto));
    } else if (item.name.toLowerCase().endsWith(".pdf")) {
      encontrados.push(caminhoCompleto);
    }
  }

  return encontrados;
}

async function main() {
  const args = process.argv.slice(2);
  const forcar = args.includes("--force");
  const arquivosAlvo = args.filter((a) => !a.startsWith("--"));

  if (arquivosAlvo.length > 0) {
    for (const alvo of arquivosAlvo) {
      await processarArquivoPdf(alvo, true);
    }
    console.log("\n🎉 Conversão pontual concluída!");
    return;
  }

  const pdfs = listarPdfs(pastaManuais);
  console.log(`📚 ${pdfs.length} PDF(s) encontrados na biblioteca...\n`);

  for (const pdf of pdfs) {
    try {
      await processarArquivoPdf(pdf, forcar);
    } catch (err) {
      console.log(`❌ Erro em ${pdf}: ${err.message || err}`);
    }
  }

  console.log("\n🎉 Processo concluído!");
}

main();