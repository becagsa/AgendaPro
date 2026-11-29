// ==========================
// api.js - compartilhado por todas as telas.
// Concentra: comunicação com a API (token, erros), formatação
// de datas/valores e as mensagens (toast).
// ==========================

const CHAVE_TOKEN = "agendapro_token";

// Mesma origem: o FastAPI serve o front e a API no mesmo endereço, então os caminhos são relativos (ex.: "/servicos"). Não há CORS.
const API_URL = "";

// ---------- Comunicação com a API ----------

/**
 * Faz uma requisição à API e devolve o JSON já convertido.
 * - Injeta o cabeçalho Authorization com o token guardado.
 * - Em erro (status >= 400) lança um Error com .message amigável e .status.
 * - Em 401 (token ausente/expirado) limpa o token e volta ao login.
 * - Em 204 (sem conteúdo, ex.: DELETE) devolve null.
 */
export async function apiFetch(caminho, opcoes = {}) {
    const cabecalhos = new Headers(opcoes.headers || {});
    const token = localStorage.getItem(CHAVE_TOKEN);

    if (token) {
        cabecalhos.set("Authorization", `Bearer ${token}`);
    }

    let resposta;

    try {
        resposta = await fetch(API_URL + caminho, {
            ...opcoes,
            headers: cabecalhos
        });
    } catch {
        const erro = new Error(
            "Não foi possível conectar ao servidor. Verifique sua conexão."
        );
        erro.status = 0;
        throw erro;
    }

    if (resposta.status === 204) {
        return null;
    }

    let corpo = null;

    try {
        corpo = await resposta.json();
    } catch {
        corpo = null;
    }

    if (!resposta.ok) {
        // 401 no login = senha errada (não é sessão expirada).
        if (resposta.status === 401 && caminho !== "/auth/login") {
            localStorage.removeItem(CHAVE_TOKEN);
            window.location.replace("index.html");
        }

        const erro = new Error(extrairMensagem(corpo, resposta.status));
        erro.status = resposta.status;
        throw erro;
    }

    return corpo;
}

// A API devolve {"detail": "texto"} (erros nossos) ou
// {"detail": [ {loc, msg}, ... ]} (validação do Pydantic, status 422).
function extrairMensagem(corpo, status) {
    const detalhe = corpo && corpo.detail;

    if (typeof detalhe === "string") {
        return detalhe;
    }

    if (Array.isArray(detalhe) && detalhe.length > 0) {
        return detalhe
            .map((item) => {
                const campo = Array.isArray(item.loc)
                    ? item.loc[item.loc.length - 1]
                    : "";
                return campo ? `${campo}: ${item.msg}` : item.msg;
            })
            .join(" | ");
    }

    if (status === 403) return "Você não tem permissão para esta ação.";
    if (status === 404) return "Item não encontrado.";
    if (status >= 500) return "Erro interno no servidor. Tente novamente.";

    return "Não foi possível concluir a operação.";
}

// ---------- Formatação ----------

const doisDigitos = (n) => String(n).padStart(2, "0");

/**
 * Aceita Date ou texto ISO. Texto só com data ("2026-12-10") devolve "10/12/2026".
 */
export function formatarData(valor) {
    if (!valor) return "";

    let data;
    let temHora = true;

    if (valor instanceof Date) {
        data = valor;
    } else if (/^\d{4}-\d{2}-\d{2}$/.test(String(valor))) {
        // new Date("2026-12-10") seria UTC e poderia mostrar o dia anterior
        const [ano, mes, dia] = String(valor).split("-").map(Number);
        data = new Date(ano, mes - 1, dia);
        temHora = false;
    } else {
        data = new Date(valor);
    }

    if (Number.isNaN(data.getTime())) return "";

    const dataTexto =
        `${doisDigitos(data.getDate())}/` +
        `${doisDigitos(data.getMonth() + 1)}/${data.getFullYear()}`;

    return temHora
        ? `${dataTexto} ${doisDigitos(data.getHours())}:${doisDigitos(data.getMinutes())}`
        : dataTexto;
}

const formatadorMoeda = new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL"
});

export function formatarMoeda(valor) {
    return formatadorMoeda.format(Number(valor) || 0);
}

// ---------- Mensagens (toast) ----------

/** tipo: "sucesso" (padrão) ou "erro". Usa textContent (sem XSS). */
export function mostrarToast(mensagem, tipo = "sucesso") {
    const container = document.getElementById("toast-container");
    if (!container) return;

    const toast = document.createElement("div");
    toast.className = tipo === "erro" ? "toast erro" : "toast";
    toast.textContent = mensagem;
    container.appendChild(toast);

    setTimeout(() => toast.remove(), 4000);
}