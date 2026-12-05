import { descricoes } from "../data/descricoes";
import { useEffect, useState, useRef } from "react";
import api, { API_URL } from "../api";
import { useParams, useNavigate } from "react-router-dom";
import { QRCodeCanvas } from "qrcode.react";
import ManualBusca from "../ManualBusca";
import "../App.css";

function Biblioteca() {
  const { nomeJogo } = useParams();
  const [manuais, setManuais] = useState([]);
  const [dadosManualJson, setDadosManualJson] = useState(null);
  const [mostrarQrCode, setMostrarQrCode] = useState(false);
  const [copiado, setCopiado] = useState(false);
  const navigate = useNavigate();

  const audioObjRef = useRef(null);
  const [estaTocando, setEstaTocando] = useState(false);

  const urlAtual = typeof window !== "undefined" ? window.location.href : "";

  const formatarNomeManual = (nomeArquivo) => {
    let nomeLimpo = nomeArquivo.replace(/\.pdf$/i, "");
    nomeLimpo = nomeLimpo.replace(/[_]/g, " ");
    nomeLimpo = nomeLimpo.replace(/\b\w/g, (l) => l.toUpperCase());
    return nomeLimpo;
  };

  const alternarMusica = () => {
    if (!audioObjRef.current) return;

    if (audioObjRef.current.paused) {
      audioObjRef.current
        .play()
        .then(() => {
          setEstaTocando(true);
          localStorage.setItem("ludoteca_musica_ligada", "true");
        })
        .catch((err) => console.log("Erro ao tocar áudio:", err));
    } else {
      audioObjRef.current.pause();
      setEstaTocando(false);
      localStorage.setItem("ludoteca_musica_ligada", "false");
    }
  };

  const copiarLink = async () => {
    if (!urlAtual) return;
    try {
      await navigator.clipboard.writeText(urlAtual);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch {
      setCopiado(false);
    }
  };

  useEffect(() => {
    setDadosManualJson(null);
    setMostrarQrCode(false);
    setCopiado(false);

    api
      .get(`/jogos/${nomeJogo}`)
      .then((response) => {
        const listaManuais = Array.isArray(response.data) ? response.data : [];
        setManuais(listaManuais);

        if (listaManuais.length > 0) {
          const nomeJsonPrincipal = `${nomeJogo}.json`;

          api
            .get(`/manual/${nomeJogo}/${nomeJsonPrincipal}`)
            .then((resJson) => {
              setDadosManualJson(resJson.data);
            })
            .catch(() => {
              const primeiroPdf = listaManuais[0];
              const nomeJsonAlternativo = primeiroPdf.replace(/\.pdf$/i, ".json");

              api
                .get(`/manual/${nomeJogo}/${nomeJsonAlternativo}`)
                .then((resAlt) => setDadosManualJson(resAlt.data))
                .catch(() => {
                  console.log("Nenhum JSON encontrado para este jogo.");
                  setDadosManualJson(null);
                });
            });
        }
      })
      .catch((err) => console.log("Erro ao buscar manuais do jogo:", err));

    const nomeMinusculo = String(nomeJogo || "").toLowerCase();
    document.body.style.backgroundImage = `url('/imagens/jogos/${nomeMinusculo}.jpg')`;

    const caminhoAudio = `/musicas/jogos/${nomeMinusculo}.mp3`;
    const audio = new Audio(caminhoAudio);
    audio.loop = true;
    audio.volume = 0.15;
    audioObjRef.current = audio;

    const musicaLigada = localStorage.getItem("ludoteca_musica_ligada");

    if (musicaLigada === "false") {
      audio.pause();
      setEstaTocando(false);
    } else {
      audio
        .play()
        .then(() => {
          setEstaTocando(true);
          localStorage.setItem("ludoteca_musica_ligada", "true");
        })
        .catch((error) => {
          console.log("Autoplay bloqueado pelo navegador.", error);
          setEstaTocando(false);
        });
    }

    return () => {
      audio.pause();
      audioObjRef.current = null;
    };
  }, [nomeJogo]);

  const chaveDescricao =
    descricoes[nomeJogo] ||
    descricoes[String(nomeJogo || "").toLowerCase()] ||
    null;

  return (
    <div className="container">
      <div
        className="controle-musica"
        style={{ display: "flex", gap: "10px", alignItems: "center" }}
      >
        <button
          type="button"
          className="botao-musica-discreto"
          onClick={() => setMostrarQrCode(true)}
          title="Compartilhar página por QR Code"
          style={{
            backgroundColor: "rgba(15, 12, 9, 0.72)",
            color: "#ffe894",
            border: "1.5px solid rgba(212, 175, 55, 0.75)",
            borderRadius: "10px",
            padding: "8px 12px",
            cursor: "pointer",
            fontWeight: "bold",
            fontSize: "0.9rem",
          }}
        >
          📱 QR Code
        </button>

        <button
          type="button"
          className="botao-musica-discreto"
          onClick={alternarMusica}
          title={estaTocando ? "Pausar Música" : "Tocar Música"}
        >
          {estaTocando ? "🎵" : "🔇"}
        </button>
      </div>

      <h1 className="titulo-jogo">
        ⚔️ {String(nomeJogo || "").replaceAll("_", " ")} 🛡️
      </h1>

      {chaveDescricao && <p className="descricao-jogo">{chaveDescricao}</p>}

      <button
        type="button"
        onClick={() => navigate("/home")}
        style={{
          position: "absolute",
          top: "25px",
          left: "30px",
          fontWeight: "bold",
          zIndex: 100,
          backgroundColor: "rgba(74, 40, 16, 0.4)",
          backdropFilter: "blur(4px)",
          color: "#fff",
          border: "2px solid rgba(212, 175, 55, 0.7)",
          borderRadius: "10px",
          padding: "10px 18px",
          cursor: "pointer",
          transition: "transform 0.2s, background-color 0.2s",
        }}
        onMouseOver={(e) => {
          e.target.style.transform = "scale(1.05)";
          e.target.style.backgroundColor = "rgba(74, 40, 16, 0.7)";
        }}
        onMouseOut={(e) => {
          e.target.style.transform = "scale(1)";
          e.target.style.backgroundColor = "rgba(74, 40, 16, 0.4)";
        }}
      >
        ⬅️ Voltar
      </button>

      <br />

      {dadosManualJson && !dadosManualJson.erro && (
        <ManualBusca manual={dadosManualJson} />
      )}

      <br />

      <h3 style={{ color: "#ffe894", marginBottom: "15px" }}>Manuais em PDF:</h3>
      <div className="lista-jogos">
        {manuais.map((manual) => (
          <div className="card-manual" key={manual}>
            <a
              href={`${API_URL}/pdf/${nomeJogo}/${manual}`}
              target="_blank"
              rel="noreferrer"
            >
              📜 {formatarNomeManual(manual)}
            </a>
          </div>
        ))}
      </div>

      {mostrarQrCode && (
        <div
          onClick={() => setMostrarQrCode(false)}
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            width: "100vw",
            height: "100vh",
            backgroundColor: "rgba(0, 0, 0, 0.88)",
            backdropFilter: "blur(5px)",
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            zIndex: 1100,
            padding: "20px",
            boxSizing: "border-box",
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              backgroundColor: "#08080a",
              border: "2px solid #d4af37",
              borderRadius: "16px",
              width: "100%",
              maxWidth: "380px",
              padding: "24px",
              boxShadow: "0 15px 40px rgba(0,0,0,0.95)",
              textAlign: "center",
              color: "#f9fafb",
              boxSizing: "border-box",
            }}
          >
            <h3 style={{ color: "#ffe894", marginTop: 0, marginBottom: "8px" }}>
              📱 Compartilhar {String(nomeJogo || "").replaceAll("_", " ")}
            </h3>
            <p style={{ fontSize: "0.9rem", color: "#d1d5db", marginBottom: "18px" }}>
              Aponte a câmera do celular para abrir esta página de manuais na mesa:
            </p>

            <div
              style={{
                backgroundColor: "#ffffff",
                padding: "14px",
                borderRadius: "12px",
                display: "inline-block",
                marginBottom: "16px",
              }}
            >
              <QRCodeCanvas value={urlAtual} size={190} level="M" />
            </div>

            <div
              style={{
                backgroundColor: "rgba(255,255,255,0.06)",
                border: "1px solid rgba(212, 175, 55, 0.35)",
                borderRadius: "8px",
                padding: "8px 10px",
                fontSize: "0.8rem",
                color: "#e5e7eb",
                wordBreak: "break-all",
                marginBottom: "16px",
              }}
            >
              {urlAtual}
            </div>

            <div style={{ display: "flex", gap: "10px", justifyContent: "center" }}>
              <button
                type="button"
                onClick={copiarLink}
                style={{
                  backgroundColor: "#d4af37",
                  color: "#050505",
                  border: "none",
                  padding: "10px 16px",
                  borderRadius: "8px",
                  fontWeight: "bold",
                  cursor: "pointer",
                  fontSize: "0.9rem",
                }}
              >
                {copiado ? "✅ Link copiado!" : "🔗 Copiar link"}
              </button>

              <button
                type="button"
                onClick={() => setMostrarQrCode(false)}
                style={{
                  backgroundColor: "rgba(255,255,255,0.1)",
                  color: "#fff",
                  border: "1px solid rgba(212, 175, 55, 0.5)",
                  padding: "10px 16px",
                  borderRadius: "8px",
                  fontWeight: "bold",
                  cursor: "pointer",
                  fontSize: "0.9rem",
                }}
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Biblioteca;