import { useState, useRef, useEffect } from "react";

const DICIONARIO_BG = {
  setup: ["setup", "preparacao", "preparar", "configurar", "montar", "inicio"],
  preparacao: ["setup", "preparation", "preparar", "configurar", "montar", "components"],
  preparar: ["setup", "preparation", "preparacao", "configurar", "montar"],
  configurar: ["setup", "preparation", "preparacao", "montar", "preparar"],
  montar: ["setup", "preparation", "preparacao", "configurar", "preparar", "board"],
  componentes: ["components", "contents", "pieces", "tokens"],
  cartas: ["cards", "card", "deck", "hand", "regiao", "santuario"],
  carta: ["card", "cards", "regiao", "santuario"],
  mao: ["hand", "cards"],
  turno: ["turn", "round", "phase", "action", "explorar"],
  turnos: ["turns", "rounds"],
  rodada: ["round", "turn", "age", "era"],
  rodadas: ["rounds", "ages", "eras"],
  acoes: ["actions", "action", "turn"],
  acao: ["action", "actions"],
  pontos: ["points", "score", "scoring", "victory", "pontuacao", "pontuacoes", "pontuando", "vencedor"],
  pontuacao: ["scoring", "score", "points", "victory", "pontuacoes", "pontuando", "vencedor", "fim do jogo"],
  pontuacoes: ["scoring", "score", "points", "victory", "pontuacao", "pontuando", "vencedor"],
  pontuando: ["scoring", "score", "points", "victory", "pontuacao", "vencedor"],
  vitoria: ["victory", "win", "winner", "points", "score", "vencedor"],
  vencedor: ["winner", "win", "victory", "points", "vitoria"],
  fim: ["end", "game end", "final", "scoring", "fim do jogo"],
  tabuleiro: ["board", "map", "area", "region"],
  regiao: ["region", "area", "territory", "kingdom", "cartas"],
  regioes: ["regions", "areas", "territories", "kingdoms", "cartas"],
  marcador: ["marker", "token", "piece", "control"],
  marcadores: ["markers", "tokens", "pieces"],
  fichas: ["tokens", "markers", "chips"],
  jogadores: ["players", "player", "jogador"],
};

const normalizar = (str) =>
  String(str || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

const limparLinha = (linha) =>
  String(linha || "")
    .replace(/\.{4,}\s*\d*\s*$/g, "")
    .replace(/[ \t]+/g, " ")
    .trim();

const pareceTopico = (linha) => {
  const l = linha.trim();
  if (!l || l.length > 65) return false;
  if (/[:]$/.test(l)) return true;
  const palavras = l.split(/\s+/);
  const tudoMaiusculo = l === l.toUpperCase() && /[A-ZÀ-Ü]/.test(l);
  return tudoMaiusculo && palavras.length <= 5;
};

export default function ManualBusca({ manual }) {
  const [busca, setBusca] = useState("");
  const [resultados, setResultados] = useState([]);
  const [secaoAtiva, setSecaoAtiva] = useState(null);
  const containerRef = useRef(null);

  const fecharBusca = () => {
    setBusca("");
    setResultados([]);
  };

  useEffect(() => {
    if (resultados.length === 0) return;

    const handleClickFora = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        fecharBusca();
      }
    };

    document.addEventListener("mousedown", handleClickFora);
    return () => {
      document.removeEventListener("mousedown", handleClickFora);
    };
  }, [resultados.length]);

  const expandirTermos = (termoBruto) => {
    const limpo = normalizar(termoBruto.trim());
    const palavras = limpo.split(/\s+/).filter((p) => p.length >= 2);
    const termos = new Set([limpo, ...palavras]);

    [limpo, ...palavras].forEach((chave) => {
      if (DICIONARIO_BG[chave]) {
        DICIONARIO_BG[chave].forEach((t) => termos.add(normalizar(t)));
      }
    });

    return {
      termoPrincipal: limpo,
      termos: Array.from(termos).filter(Boolean),
    };
  };

  const extrairTextosDoJson = (obj, prefixo = "") => {
    let lista = [];
    if (typeof obj === "string") {
      const limpo = obj.trim();
      if (limpo) {
        lista.push({ secao: prefixo || "Regra", texto: limpo });
      }
    } else if (Array.isArray(obj)) {
      obj.forEach((item, i) => {
        lista = lista.concat(extrairTextosDoJson(item, `${prefixo} (${i + 1})`));
      });
    } else if (obj && typeof obj === "object") {
      Object.entries(obj).forEach(([chave, valor]) => {
        const novoPrefixo = prefixo ? `${prefixo} > ${chave}` : chave;
        lista = lista.concat(extrairTextosDoJson(valor, novoPrefixo));
      });
    }
    return lista;
  };

  const quebrarEmBlocosDeTopico = (texto, tituloSecaoPadrao) => {
    const linhas = String(texto || "")
      .split(/\r?\n/)
      .map(limparLinha)
      .filter(Boolean);

    const blocos = [];
    let subtituloAtual = tituloSecaoPadrao;
    let linhasAtuais = [];

    const flush = () => {
      if (linhasAtuais.length === 0) return;
      const corpo = linhasAtuais.join("\n").trim();
      if (corpo.length > 10) {
        blocos.push({
          subtitulo: subtituloAtual,
          conteudo: corpo,
        });
      }
      linhasAtuais = [];
    };

    for (const linha of linhas) {
      if (pareceTopico(linha) && linhasAtuais.length > 0) {
        flush();
        subtituloAtual = linha.replace(/:$/, "").trim();
        linhasAtuais.push(linha);
      } else {
        if (pareceTopico(linha) && linhasAtuais.length === 0) {
          subtituloAtual = linha.replace(/:$/, "").trim();
        }
        linhasAtuais.push(linha);

        // Evita blocos gigantescos se o texto não tiver tópicos
        const tamanhoAtual = linhasAtuais.join("\n").length;
        if (tamanhoAtual > 1100 && /[.!?]$/.test(linha)) {
          flush();
        }
      }
    }

    flush();
    return blocos;
  };

  const contarOcorrencias = (textoNorm, termoNorm) => {
    if (!termoNorm || !textoNorm) return 0;
    let contador = 0;
    let pos = textoNorm.indexOf(termoNorm);
    while (pos !== -1) {
      contador += 1;
      pos = textoNorm.indexOf(termoNorm, pos + termoNorm.length);
    }
    return contador;
  };

  const montarPreviewCurto = (conteudo) => {
    const linhaLimpa = conteudo.replace(/\s*\n\s*/g, " • ").trim();
    if (linhaLimpa.length <= 180) return linhaLimpa;
    return `${linhaLimpa.slice(0, 180).trim()}...`;
  };

  const pesquisar = (termoDigitado) => {
    setBusca(termoDigitado);

    if (!termoDigitado.trim() || termoDigitado.trim().length < 2) {
      setResultados([]);
      return;
    }

    const { termoPrincipal, termos: termosBusca } = expandirTermos(termoDigitado);
    const candidatos = [];
    const secoesExtraidas = extrairTextosDoJson(manual);

    secoesExtraidas.forEach(({ secao, texto }) => {
      const tituloSecao = secao
        .replace(/_/g, " ")
        .replace(/\b\w/g, (l) => l.toUpperCase());
      const secaoNorm = normalizar(secao);
      const blocos = quebrarEmBlocosDeTopico(texto, tituloSecao);

      blocos.forEach((bloco, idx) => {
        const subtituloNorm = normalizar(bloco.subtitulo);
        const conteudoNorm = normalizar(bloco.conteudo);
        let pontuacao = 0;

        if (termoPrincipal && subtituloNorm.includes(termoPrincipal)) {
          pontuacao += 22;
        }
        if (termoPrincipal && secaoNorm.includes(termoPrincipal)) {
          pontuacao += 16;
        }
        if (termoPrincipal && conteudoNorm.includes(termoPrincipal)) {
          pontuacao += 12;
        }

        termosBusca.forEach((termo) => {
          const hitsSub = contarOcorrencias(subtituloNorm, termo);
          const hitsSec = contarOcorrencias(secaoNorm, termo);
          const hitsCont = contarOcorrencias(conteudoNorm, termo);

          if (hitsSub > 0) pontuacao += hitsSub * 10;
          if (hitsSec > 0) pontuacao += hitsSec * 7;
          if (hitsCont > 0) pontuacao += Math.min(hitsCont, 4) * 4;
        });

        if (pontuacao > 0) {
          const tituloExibicao =
            bloco.subtitulo &&
            normalizar(bloco.subtitulo) !== normalizar(tituloSecao)
              ? `${tituloSecao} — ${bloco.subtitulo}`
              : bloco.subtitulo || tituloSecao;

          candidatos.push({
            chave: `${secao}-${bloco.subtitulo}-${idx}`,
            titulo: tituloExibicao,
            textoCompleto: bloco.conteudo,
            trecho: montarPreviewCurto(bloco.conteudo),
            termosBuscados: termosBusca,
            pontuacao,
          });
        }
      });
    });

    candidatos.sort((a, b) => b.pontuacao - a.pontuacao);

    const melhorPontuacao = candidatos[0]?.pontuacao || 0;
    const corteMinimo =
      melhorPontuacao >= 16 ? Math.max(10, melhorPontuacao * 0.45) : 4;
    const filtrados = candidatos
      .filter((item) => item.pontuacao >= corteMinimo)
      .slice(0, 5);

    setResultados(filtrados.length > 0 ? filtrados : candidatos.slice(0, 3));
  };

  const destacarTexto = (texto, termos) => {
    if (!termos || termos.length === 0) return texto;
    const escapar = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const ordenados = [...termos].sort((a, b) => b.length - a.length);
    const regex = new RegExp(`(${ordenados.map(escapar).join("|")})`, "gi");
    const partes = texto.split(regex);

    return partes.map((parte, i) => {
      const ehMatch = ordenados.some((t) => normalizar(parte) === normalizar(t));
      return ehMatch ? (
        <mark
          key={i}
          style={{
            backgroundColor: "#d4af37",
            color: "#050505",
            padding: "0 4px",
            borderRadius: "4px",
            fontWeight: "bold",
          }}
        >
          {parte}
        </mark>
      ) : (
        parte
      );
    });
  };

  return (
    <div
      ref={containerRef}
      style={{
        width: "100%",
        maxWidth: "600px",
        margin: "0 auto 25px auto",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        fontFamily: "inherit",
        position: "relative",
      }}
    >
      <input
        type="text"
        placeholder="🔍 Pesquisar setup, montar, pontuação, cartas..."
        value={busca}
        onChange={(e) => pesquisar(e.target.value)}
        style={{
          width: "100%",
          padding: "14px 20px",
          backgroundColor: "rgba(12, 12, 14, 0.94)",
          backdropFilter: "blur(6px)",
          border: "2px solid rgba(212, 175, 55, 0.75)",
          borderRadius: "12px",
          color: "#f9fafb",
          fontSize: "1rem",
          outline: "none",
          boxShadow: "0 8px 16px rgba(0,0,0,0.45)",
          boxSizing: "border-box",
          textAlign: "left",
          transition: "all 0.3s ease",
        }}
        onFocus={(e) => (e.target.style.borderColor = "#ffe894")}
        onBlur={(e) => (e.target.style.borderColor = "rgba(212, 175, 55, 0.75)")}
      />

      {resultados.length > 0 && (
        <div
          style={{
            marginTop: "10px",
            background: "rgba(8, 8, 10, 0.98)",
            backdropFilter: "blur(8px)",
            border: "1px solid rgba(212, 175, 55, 0.45)",
            padding: "15px",
            borderRadius: "12px",
            boxShadow: "0 10px 25px rgba(0,0,0,0.75)",
            maxHeight: "340px",
            overflowY: "auto",
            position: "absolute",
            top: "100%",
            width: "100%",
            zIndex: 50,
            boxSizing: "border-box",
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              borderBottom: "1px solid rgba(212, 175, 55, 0.25)",
              paddingBottom: "8px",
              marginBottom: "12px",
            }}
          >
            <h4
              style={{
                color: "#ffe894",
                margin: 0,
                fontSize: "1rem",
              }}
            >
              📜 Trechos relevantes ({resultados.length})
            </h4>

            <button
              type="button"
              onClick={fecharBusca}
              style={{
                width: "32px",
                height: "32px",
                borderRadius: "50%",
                border: "1px solid rgba(212,175,55,0.5)",
                background: "rgba(212,175,55,0.2)",
                color: "#fff",
                fontWeight: "bold",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                padding: 0,
                cursor: "pointer",
                flexShrink: 0,
              }}
            >
              ✕
            </button>
          </div>

          {resultados.map((item) => (
            <div
              key={item.chave}
              onClick={() => setSecaoAtiva(item)}
              style={{
                marginBottom: "10px",
                borderBottom: "1px solid rgba(255,255,255,0.08)",
                paddingBottom: "10px",
                paddingLeft: "8px",
                paddingRight: "8px",
                borderRadius: "8px",
                cursor: "pointer",
                transition: "background 0.2s",
              }}
              onMouseOver={(e) =>
                (e.currentTarget.style.backgroundColor = "rgba(212, 175, 55, 0.14)")
              }
              onMouseOut={(e) =>
                (e.currentTarget.style.backgroundColor = "transparent")
              }
            >
              <strong style={{ color: "#ffd700", fontSize: "0.95rem" }}>
                {item.titulo} 🔍
              </strong>
              <p
                style={{
                  fontSize: "0.86rem",
                  color: "#e5e7eb",
                  margin: "5px 0 0 0",
                  lineHeight: "1.45",
                }}
              >
                {destacarTexto(item.trecho, item.termosBuscados)}
              </p>
            </div>
          ))}
        </div>
      )}

      {secaoAtiva && (
        <div
          onClick={() => setSecaoAtiva(null)}
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            width: "100vw",
            height: "100vh",
            backgroundColor: "rgba(0, 0, 0, 0.92)",
            backdropFilter: "blur(5px)",
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            zIndex: 1000,
            padding: "20px",
            boxSizing: "border-box",
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              backgroundColor: "#050505",
              border: "2px solid #d4af37",
              borderRadius: "16px",
              width: "100%",
              maxWidth: "720px",
              maxHeight: "82vh",
              display: "flex",
              flexDirection: "column",
              boxShadow: "0 15px 40px rgba(0,0,0,0.95)",
              padding: "25px",
              boxSizing: "border-box",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                borderBottom: "1px solid rgba(212, 175, 55, 0.3)",
                paddingBottom: "12px",
                marginBottom: "16px",
              }}
            >
              <h3 style={{ color: "#ffe894", margin: 0, fontSize: "1.2rem" }}>
                📜 {secaoAtiva.titulo}
              </h3>
              <button
                type="button"
                onClick={() => setSecaoAtiva(null)}
                style={{
                  background: "rgba(212, 175, 55, 0.16)",
                  border: "1px solid #d4af37",
                  color: "#fff",
                  borderRadius: "50%",
                  width: "32px",
                  height: "32px",
                  cursor: "pointer",
                  fontWeight: "bold",
                  fontSize: "1rem",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                ✕
              </button>
            </div>

            <div
              style={{
                overflowY: "auto",
                color: "#f3f4f6",
                fontSize: "1.05rem",
                lineHeight: "1.8",
                textAlign: "left",
                paddingRight: "10px",
                whiteSpace: "pre-line",
              }}
            >
              {destacarTexto(secaoAtiva.textoCompleto, secaoAtiva.termosBuscados)}
            </div>

            <div style={{ marginTop: "20px", textAlign: "right" }}>
              <button
                type="button"
                onClick={() => setSecaoAtiva(null)}
                style={{
                  backgroundColor: "#d4af37",
                  color: "#050505",
                  border: "none",
                  padding: "10px 20px",
                  borderRadius: "8px",
                  fontWeight: "bold",
                  cursor: "pointer",
                  fontSize: "0.95rem",
                }}
              >
                Fechar Regra
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}