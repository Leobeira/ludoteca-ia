const fs = require("fs");
const path = require("path");

function normalizarChave(titulo) {
  return titulo
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

function pareceCabecalho(linha) {
  const limpa = linha.trim();
  if (!limpa || limpa.length > 60) return false;

  // Ex: "Setup:", "Turno:", "Fim do jogo:", "Pontuando:", "Vencedor:"
  if (/^[A-Za-zÀ-ÿ0-9\s\-–()]+:\s*$/.test(limpa)) return true;

  // Ex: "SETUP", "PONTUAÇÃO", "TURNO DO JOGADOR"
  const semAcento = limpa.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const palavras = semAcento.split(/\s+/);
  if (
    semAcento === semAcento.toUpperCase() &&
    /[A-Z]/.test(semAcento) &&
    palavras.length <= 5 &&
    !limpa.startsWith("-") &&
    !/^\d+[.)]/.test(limpa)
  ) {
    return true;
  }

  return false;
}

function converterTxtParaJson(caminhoTxt) {
  const caminhoAbsoluto = path.resolve(caminhoTxt);

  if (!fs.existsSync(caminhoAbsoluto)) {
    console.log(`❌ Arquivo não encontrado: ${caminhoAbsoluto}`);
    return;
  }

  const conteudoTxt = fs.readFileSync(caminhoAbsoluto, "utf8");
  const linhas = conteudoTxt.split(/\r?\n/);

  const resultado = {};
  let secaoAtual = "geral";
  let bufferLinhas = [];

  const salvarSecao = () => {
    const texto = bufferLinhas.join("\n").trim();
    if (!texto) return;

    const chaveBase = normalizarChave(secaoAtual) || "geral";
    if (resultado[chaveBase]) {
      resultado[chaveBase] += `\n\n${texto}`;
    } else {
      resultado[chaveBase] = texto;
    }
    bufferLinhas = [];
  };

  for (const linha of linhas) {
    const limpa = linha.trim();
    if (!limpa) {
      if (bufferLinhas.length > 0 && bufferLinhas[bufferLinhas.length - 1] !== "") {
        bufferLinhas.push("");
      }
      continue;
    }

    if (pareceCabecalho(limpa)) {
      salvarSecao();
      secaoAtual = limpa.replace(/:\s*$/, "").trim();
    } else {
      bufferLinhas.push(limpa);
    }
  }

  salvarSecao();

  // Garante que nunca gere JSON vazio
  if (Object.keys(resultado).length === 0 && conteudoTxt.trim()) {
    resultado.conteudo_completo = conteudoTxt.trim();
  }

  const caminhoJson = caminhoAbsoluto.replace(/\.txt$/i, ".json");
  fs.writeFileSync(caminhoJson, JSON.stringify(resultado, null, 2), "utf8");

  console.log(`✅ JSON gerado com sucesso: ${caminhoJson}`);
  console.log(`📑 Seções criadas: ${Object.keys(resultado).join(", ")}`);
}

const alvo = process.argv[2];
if (!alvo) {
  console.log("Uso: node txt-para-json.js manuais/textos/Faraway/seu_arquivo.txt");
} else {
  converterTxtParaJson(alvo);
}