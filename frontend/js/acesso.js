// ================
// acesso.js - tela de login e cadastro (index.html)
// ============
import { apiFetch, mostrarToast } from "./api.js";

const CHAVE_TOKEN = "agendapro_token";

const abaEntrar = document.getElementById("aba-entrar");
const abaCadastro = document.getElementById("aba-cadastro");
const formEntrar = document.getElementById("form-entrar");
const formCadastro = document.getElementById("form-cadastro");

// ---------- Abas ----------
function trocarAba(entrar) {
    abaEntrar.classList.toggle("ativa", entrar);
    abaCadastro.classList.toggle("ativa", !entrar);
    abaEntrar.setAttribute("aria-selected", String(entrar));
    abaCadastro.setAttribute("aria-selected", String(!entrar));
    formEntrar.classList.toggle("escondido", !entrar);
    formCadastro.classList.toggle("escondido", entrar);
}

abaEntrar.addEventListener("click", () => trocarAba(true));
abaCadastro.addEventListener("click", () => trocarAba(false));

// ---------- Mostrar/ocultar senha ----------
document.querySelectorAll("[data-toggle-password]").forEach((botao) => {
    botao.addEventListener("click", () => {
        const campo = document.getElementById(botao.dataset.togglePassword);
        const mostrar = campo.type === "password";
        campo.type = mostrar ? "text" : "password";
        botao.setAttribute("aria-pressed", String(mostrar));
        botao.setAttribute("aria-label", mostrar ? "Ocultar senha" : "Mostrar senha");
    });
});

// ---------- Força da senha ----------
const campoSenhaCadastro = document.getElementById("cadastro-senha");
const barras = document.querySelectorAll(".forca-barras span");
const textoForca = document.getElementById("texto-forca");

function calcularForca(senha) {
    let pontos = 0;
    if (senha.length >= 8) pontos++;
    if (/[a-z]/.test(senha) && /[A-Z]/.test(senha)) pontos++;
    if (/\d/.test(senha)) pontos++;
    if (/[^A-Za-z0-9]/.test(senha)) pontos++;
    return pontos; // 0 a 4
}

campoSenhaCadastro.addEventListener("input", () => {
    const senha = campoSenhaCadastro.value;
    const pontos = senha ? calcularForca(senha) : 0;
    const classe = pontos <= 1 ? "fraca" : pontos <= 3 ? "media" : "forte";
    const textos = ["Digite uma senha", "Fraca", "Média", "Boa", "Forte"];

    barras.forEach((barra, i) => {
        barra.className = i < pontos ? classe : "";
    });
    textoForca.textContent = textos[pontos];
});

// ---------- Máscara do telefone ----------
const campoTelefone = document.getElementById("cadastro-telefone");

campoTelefone.addEventListener("input", () => {
    const numeros = campoTelefone.value.replace(/\D/g, "").slice(0, 11);
    let texto = numeros;

    if (numeros.length > 6) {
        const meio = numeros.length === 11 ? 7 : 6;
        texto = `(${numeros.slice(0, 2)}) ${numeros.slice(2, meio)}-${numeros.slice(meio)}`;
    } else if (numeros.length > 2) {
        texto = `(${numeros.slice(0, 2)}) ${numeros.slice(2)}`;
    }

    campoTelefone.value = texto;
});

// ---------- Utilitários de formulário ----------
function mostrarErroCampo(idCampo, idErro, mensagem) {
    document.getElementById(idErro).textContent = mensagem;
    document.getElementById(idCampo).classList.toggle("invalido", Boolean(mensagem));
}

function limparErros(pares) {
    pares.forEach(([campo, erro]) => mostrarErroCampo(campo, erro, ""));
}

function emCarregamento(botao, ativo) {
    botao.disabled = ativo;
    botao.classList.toggle("carregando", ativo);
}

const emailValido = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

// ---------- Login ----------
// Guarda o token, descobre o perfil em /auth/me e redireciona.
async function entrar(email, senha) {
    // O login da API usa formulário (OAuth2): "username" recebe o e-mail.
    const resposta = await apiFetch("/auth/login", {
        method: "POST",
        body: new URLSearchParams({ username: email, password: senha })
    });

    localStorage.setItem(CHAVE_TOKEN, resposta.access_token);

    const usuario = await apiFetch("/auth/me");
    window.location.replace(
        usuario.perfil === "admin" ? "admin-agenda.html" : "painel.html"
    );
}

const paresLogin = [
    ["login-email", "erro-login-email"],
    ["login-senha", "erro-login-senha"]
];

formEntrar.addEventListener("submit", async (evento) => {
    evento.preventDefault();
    limparErros(paresLogin);

    const email = document.getElementById("login-email").value.trim();
    const senha = document.getElementById("login-senha").value;
    let valido = true;

    if (!emailValido(email)) {
        mostrarErroCampo("login-email", "erro-login-email", "Informe um e-mail válido.");
        valido = false;
    }
    if (!senha) {
        mostrarErroCampo("login-senha", "erro-login-senha", "Informe sua senha.");
        valido = false;
    }
    if (!valido) return;

    const botao = document.getElementById("botao-login");
    emCarregamento(botao, true);

    try {
        await entrar(email, senha);
    } catch (erro) {
        mostrarErroCampo("login-senha", "erro-login-senha", erro.message);
        emCarregamento(botao, false);
    }
});

// ---------- Cadastro ----------
const paresCadastro = [
    ["cadastro-nome", "erro-cadastro-nome"],
    ["cadastro-email", "erro-cadastro-email"],
    ["cadastro-telefone", "erro-cadastro-telefone"],
    ["cadastro-senha", "erro-cadastro-senha"]
];

formCadastro.addEventListener("submit", async (evento) => {
    evento.preventDefault();
    limparErros(paresCadastro);

    const nome = document.getElementById("cadastro-nome").value.trim();
    const email = document.getElementById("cadastro-email").value.trim();
    const telefone = campoTelefone.value.trim();
    const senha = campoSenhaCadastro.value;
    let valido = true;

    if (nome.length < 2) {
        mostrarErroCampo("cadastro-nome", "erro-cadastro-nome", "Informe seu nome.");
        valido = false;
    }
    if (!emailValido(email)) {
        mostrarErroCampo("cadastro-email", "erro-cadastro-email", "Informe um e-mail válido.");
        valido = false;
    }
    if (telefone && telefone.replace(/\D/g, "").length < 10) {
        mostrarErroCampo("cadastro-telefone", "erro-cadastro-telefone", "Telefone incompleto.");
        valido = false;
    }
    if (senha.length < 8) {
        mostrarErroCampo("cadastro-senha", "erro-cadastro-senha", "A senha deve ter no mínimo 8 caracteres.");
        valido = false;
    }
    if (!valido) return;

    const botao = document.getElementById("botao-cadastro");
    emCarregamento(botao, true);

    try {
        await apiFetch("/auth/register", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                nome,
                email,
                senha,
                telefone: telefone || null
            })
        });

        mostrarToast("Conta criada! Entrando...");
        await entrar(email, senha);
    } catch (erro) {
        // 409 = e-mail já cadastrado: mostramos junto do campo e-mail
        const idCampo = erro.status === 409 ? "cadastro-email" : "cadastro-senha";
        const idErro = erro.status === 409 ? "erro-cadastro-email" : "erro-cadastro-senha";
        mostrarErroCampo(idCampo, idErro, erro.message);
        emCarregamento(botao, false);
    }
});

// ---------- Já está logado? ----------
// Se existe token válido, pula direto para a tela certa.
(async function redirecionarSeLogado() {
    if (!localStorage.getItem(CHAVE_TOKEN)) return;

    try {
        const usuario = await apiFetch("/auth/me");
        window.location.replace(
            usuario.perfil === "admin" ? "admin-agenda.html" : "painel.html"
        );
    } catch {
        localStorage.removeItem(CHAVE_TOKEN);
    }
})();