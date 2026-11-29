
import {
    apiFetch,
    formatarMoeda,
    formatarData,
    mostrarToast
} from "./api.js";

// ==========================================
// ELEMENTOS E VARIÁVEIS
// ==========================================

let etapaAtual = 1;

let usuario = null;
let servicos = [];
let profissionais = [];
let horariosDisponiveis = [];

let servicoSelecionado = null;
let profissionalSelecionado = null;
let dataSelecionada = null;
let horarioSelecionado = null;

let enviando = false;

const etapas = document.querySelectorAll(".conteudo-etapa");

const botaoVoltar = document.getElementById("botao-voltar");
const botaoAvancar = document.getElementById("botao-avancar");

const mensagemGeral = document.getElementById("mensagem-geral");

const listaServicos = document.getElementById("lista-servicos");
const listaProfissionais = document.getElementById("lista-profissionais");
const calendario = document.getElementById("calendario");
const listaHorarios = document.getElementById("lista-horarios");

// ==========================================
// FUNÇÕES AUXILIARES
// ==========================================

// Cria elementos sem utilizar innerHTML.
function criarElemento(tag, classe, texto = "") {
    const elemento = document.createElement(tag);

    if (classe) elemento.className = classe;

    if (texto !== undefined && texto !== null) {
        elemento.textContent = String(texto);
    }

    return elemento;
}

// Converte uma data para AAAA-MM-DD sem alterar o fuso local.
function dataParaISO(data) {
    const ano = data.getFullYear();
    const mes = String(data.getMonth() + 1).padStart(2, "0");
    const dia = String(data.getDate()).padStart(2, "0");

    return `${ano}-${mes}-${dia}`;
}

// Formata uma data para exibição.
function dataParaExibicao(data) {
    const [ano, mes, dia] = data.split("-");

    return `${dia}/${mes}/${ano}`;
}

// Converte uma data local e horário para o formato exigido pela API.
function montarDataHora(data, horario) {
    return `${data}T${horario}:00`;
}

// Exibe mensagem de erro ou aviso.
function mostrarMensagem(mensagem, conflito = false) {
    mensagemGeral.hidden = false;
    mensagemGeral.textContent = mensagem;

    mensagemGeral.classList.toggle("conflito", conflito);

    mensagemGeral.scrollIntoView({
        behavior: "smooth",
        block: "nearest"
    });
}

// Esconde mensagem de erro.
function limparMensagem() {
    mensagemGeral.hidden = true;
    mensagemGeral.textContent = "";
    mensagemGeral.classList.remove("conflito");
}

// Trata erros HTTP da API.
function obterStatusErro(erro) {
    return erro.status ??
        erro.statusCode ??
        erro.response?.status ??
        erro.cause?.status ??
        null;
}

// ==========================================
// AUTENTICAÇÃO
// ==========================================

async function verificarUsuario() {
    if (!localStorage.getItem("agendapro_token")) {
        window.location.replace("index.html");
        return false;
    }

    try {
        usuario = await apiFetch("/auth/me");

        if (usuario.perfil !== "cliente") {
            if (usuario.perfil === "admin") {
                window.location.replace("admin-agenda.html");
            } else {
                localStorage.removeItem("agendapro_token");
                window.location.replace("index.html");
            }

            return false;
        }

        const nome = usuario.nome || "Cliente";

        document.getElementById("menu-nome").textContent = nome;
        document.getElementById("avatar-usuario").textContent =
            nome.charAt(0).toUpperCase();

        return true;

    } catch (erro) {
        mostrarMensagem(
            "Não foi possível verificar sua conta. Tente novamente."
        );

        return false;
    }
}

// ==========================================
// CARREGAMENTO DOS SERVIÇOS
// ==========================================

async function carregarServicos() {
    listaServicos.replaceChildren();

    const carregando = criarElemento(
        "p",
        "carregando-texto",
        "Carregando serviços disponíveis..."
    );

    listaServicos.appendChild(carregando);

    try {
        const resposta = await apiFetch("/servicos");

        if (!Array.isArray(resposta)) {
            throw new Error("Resposta inválida ao carregar serviços.");
        }

        servicos = resposta;

        listaServicos.replaceChildren();

        if (servicos.length === 0) {
            listaServicos.appendChild(
                criarElemento(
                    "p",
                    "carregando-texto",
                    "Nenhum serviço está disponível no momento."
                )
            );

            return;
        }

        servicos.forEach(servico => {
            listaServicos.appendChild(criarCardServico(servico));
        });

    } catch (erro) {
        listaServicos.replaceChildren();

        const mensagem = criarElemento(
            "p",
            "carregando-texto",
            "Não foi possível carregar os serviços."
        );

        listaServicos.appendChild(mensagem);

        mostrarMensagem(erro.message);
    }
}

// Cria o card de cada serviço.
function criarCardServico(servico) {
    const card = criarElemento("button", "card-servico");

    card.type = "button";
    card.dataset.id = String(servico.id);
    card.setAttribute("aria-pressed", "false");

    const icone = criarElemento("span", "servico-icone", "✦");

    const marcador = criarElemento("span", "marcador-selecao", "✓");

    const nome = criarElemento(
        "h3",
        "",
        servico.nome
    );

    const duracao = criarElemento(
        "p",
        "servico-duracao",
        `${servico.duracao_min} minutos`
    );

    const preco = criarElemento(
        "p",
        "servico-preco",
        formatarMoeda(servico.preco)
    );

    card.append(icone, marcador, nome, duracao, preco);

    card.addEventListener("click", () => {
        selecionarServico(servico);
    });

    return card;
}

// Seleciona um serviço e atualiza a interface.
function selecionarServico(servico) {
    servicoSelecionado = servico;

    profissionalSelecionado = null;
    dataSelecionada = null;
    horarioSelecionado = null;
    horariosDisponiveis = [];

    document.querySelectorAll(".card-servico").forEach(card => {
        const selecionado = card.dataset.id === String(servico.id);

        card.classList.toggle("selecionado", selecionado);
        card.setAttribute("aria-pressed", String(selecionado));
    });

    botaoAvancar.disabled = false;

    // Recarrega os profissionais para o serviço selecionado.
    prepararProfissionais();
}

// ==========================================
// CARREGAMENTO DOS PROFISSIONAIS
// ==========================================

async function carregarProfissionais() {
    const resposta = await apiFetch("/profissionais");

    if (!Array.isArray(resposta)) {
        throw new Error("Não foi possível carregar os profissionais.");
    }

    profissionais = resposta;
}

// Filtra profissionais ativos que realizam o serviço.
function obterProfissionaisDoServico() {
    if (!servicoSelecionado) return [];

    return profissionais.filter(profissional => {
        const ativo = profissional.ativo === true;

        const realizaServico = Array.isArray(profissional.servicos) &&
            profissional.servicos.some(item =>
                String(item.id) === String(servicoSelecionado.id)
            );

        return ativo && realizaServico;
    });
}

// Prepara a segunda etapa.
function prepararProfissionais() {
    listaProfissionais.replaceChildren();

    const disponiveis = obterProfissionaisDoServico();

    if (disponiveis.length === 0) {
        listaProfissionais.appendChild(
            criarElemento(
                "p",
                "carregando-texto",
                "Não encontramos profissionais ativos para este serviço."
            )
        );

        return;
    }

    disponiveis.forEach(profissional => {
        listaProfissionais.appendChild(
            criarCardProfissional(profissional)
        );
    });
}

// Cria o card do profissional.
function criarCardProfissional(profissional) {
    const card = criarElemento("button", "card-profissional");

    card.type = "button";
    card.dataset.id = String(profissional.id);
    card.setAttribute("aria-pressed", "false");

    const avatar = criarElemento(
        "span",
        "avatar-profissional",
        profissional.nome?.charAt(0).toUpperCase() || "P"
    );

    const informacoes = criarElemento("div", "info-profissional");

    informacoes.appendChild(
        criarElemento("strong", "", profissional.nome)
    );

    informacoes.appendChild(
        criarElemento(
            "span",
            "",
            profissional.especialidade || "Profissional"
        )
    );

    const check = criarElemento("span", "profissional-check", "✓");

    card.append(avatar, informacoes, check);

    card.addEventListener("click", () => {
        selecionarProfissional(profissional);
    });

    return card;
}

// Seleciona o profissional.
function selecionarProfissional(profissional) {
    profissionalSelecionado = profissional;

    dataSelecionada = null;
    horarioSelecionado = null;
    horariosDisponiveis = [];

    document.querySelectorAll(".card-profissional").forEach(card => {
        const selecionado =
            card.dataset.id === String(profissional.id);

        card.classList.toggle("selecionado", selecionado);
        card.setAttribute("aria-pressed", String(selecionado));
    });

    botaoAvancar.disabled = false;
}

// ==========================================
// CALENDÁRIO DE 30 DIAS
// ==========================================

function gerarCalendario() {
    calendario.replaceChildren();

    const hoje = new Date();
    hoje.setHours(0, 0, 0, 0);

    const primeiroDiaSemana = hoje.getDay();

    // Espaços vazios antes do primeiro dia.
    for (let i = 0; i < primeiroDiaSemana; i++) {
        calendario.appendChild(
            criarElemento("span", "dia-vazio")
        );
    }

    // Exibe hoje e os próximos 29 dias.
    for (let i = 0; i < 30; i++) {
        const data = new Date(hoje);

        data.setDate(hoje.getDate() + i);

        const iso = dataParaISO(data);

        const botao = criarElemento(
            "button",
            "dia-calendario",
            String(data.getDate())
        );

        botao.type = "button";
        botao.dataset.data = iso;

        botao.setAttribute(
            "aria-label",
            dataParaExibicao(iso)
        );

        if (i === 0) {
            botao.classList.add("hoje");
        }

        botao.addEventListener("click", () => {
            selecionarData(iso);
        });

        calendario.appendChild(botao);
    }
}

// Seleciona uma data.
async function selecionarData(data) {
    dataSelecionada = data;
    horarioSelecionado = null;

    document.querySelectorAll(".dia-calendario").forEach(botao => {
        const selecionado = botao.dataset.data === data;

        botao.classList.toggle("selecionado", selecionado);
        botao.setAttribute("aria-pressed", String(selecionado));
    });

    document.getElementById("data-horarios").textContent =
        dataParaExibicao(data);

    await carregarHorarios();

    atualizarBotaoAvancar();
}

// ==========================================
// CONSULTA DOS HORÁRIOS LIVRES
// ==========================================

async function carregarHorarios() {
    listaHorarios.replaceChildren();

    const carregando = criarElemento(
        "p",
        "carregando-texto",
        "Buscando horários disponíveis..."
    );

    listaHorarios.appendChild(carregando);

    horarioSelecionado = null;
    horariosDisponiveis = [];

    try {
        const parametros = new URLSearchParams({
            profissional_id: profissionalSelecionado.id,
            servico_id: servicoSelecionado.id,
            data: dataSelecionada
        });

        const resposta = await apiFetch(
            `/agendamentos/horarios-livres?${parametros.toString()}`
        );

        if (!Array.isArray(resposta)) {
            throw new Error("Resposta inválida ao consultar horários.");
        }

        // Evita apresentar horários passados no dia atual.
        const agora = new Date();

        horariosDisponiveis = resposta.filter(horario => {
            if (typeof horario !== "string") return false;

            const partes = horario.split(":");

            if (
                partes.length !== 2 ||
                !partes.every(parte => /^\d{2}$/.test(parte))
            ) {
                return false;
            }

            const horas = Number(partes[0]);
            const minutos = Number(partes[1]);

            if (horas > 23 || minutos > 59) return false;

            if (dataSelecionada !== dataParaISO(agora)) {
                return true;
            }

            const horarioData = new Date(
                agora.getFullYear(),
                agora.getMonth(),
                agora.getDate(),
                horas,
                minutos
            );

            return horarioData > agora;
        });

        renderizarHorarios();

    } catch (erro) {
        listaHorarios.replaceChildren();

        listaHorarios.appendChild(
            criarElemento(
                "p",
                "estado-horarios",
                "Não foi possível consultar os horários. Selecione novamente a data para tentar."
            )
        );

        mostrarMensagem(erro.message);
    }

    atualizarBotaoAvancar();
}

// Desenha os botões dos horários.
function renderizarHorarios() {
    listaHorarios.replaceChildren();

    if (horariosDisponiveis.length === 0) {
        listaHorarios.appendChild(
            criarElemento(
                "p",
                "estado-horarios",
                "Não há horários disponíveis nesta data. Escolha outro dia."
            )
        );

        return;
    }

    horariosDisponiveis.forEach(horario => {
        const botao = criarElemento(
            "button",
            "botao-horario",
            horario
        );

        botao.type = "button";
        botao.setAttribute("aria-pressed", "false");

        botao.addEventListener("click", () => {
            selecionarHorario(horario);
        });

        listaHorarios.appendChild(botao);
    });
}

// Seleciona o horário escolhido.
function selecionarHorario(horario) {
    horarioSelecionado = horario;

    document.querySelectorAll(".botao-horario").forEach(botao => {
        const selecionado = botao.textContent === horario;

        botao.classList.toggle("selecionado", selecionado);
        botao.setAttribute("aria-pressed", String(selecionado));
    });

    limparMensagem();
    atualizarBotaoAvancar();
}

// ==========================================
// RESUMO DO AGENDAMENTO
// ==========================================

function adicionarItemResumo(container, titulo, valor, classe = "") {
    const item = criarElemento("div", `item-resumo ${classe}`);

    item.appendChild(
        criarElemento("small", "", titulo)
    );

    item.appendChild(
        criarElemento("strong", "", valor)
    );

    container.appendChild(item);
}

// Monta o resumo antes da confirmação.
function renderizarResumo() {
    const container = document.getElementById("dados-resumo");

    container.replaceChildren();

    adicionarItemResumo(
        container,
        "Serviço",
        servicoSelecionado.nome
    );

    adicionarItemResumo(
        container,
        "Profissional",
        profissionalSelecionado.nome
    );

    adicionarItemResumo(
        container,
        "Data",
        dataParaExibicao(dataSelecionada)
    );

    adicionarItemResumo(
        container,
        "Horário",
        horarioSelecionado
    );

    adicionarItemResumo(
        container,
        "Duração",
        `${servicoSelecionado.duracao_min} minutos`
    );

    adicionarItemResumo(
        container,
        "Valor",
        formatarMoeda(servicoSelecionado.preco),
        "preco"
    );
}

// ==========================================
// NAVEGAÇÃO ENTRE ETAPAS
// ==========================================

function podeAvancar() {
    if (etapaAtual === 1) {
        return Boolean(servicoSelecionado);
    }

    if (etapaAtual === 2) {
        return Boolean(profissionalSelecionado);
    }

    if (etapaAtual === 3) {
        return Boolean(
            dataSelecionada &&
            horarioSelecionado &&
            horariosDisponiveis.includes(horarioSelecionado)
        );
    }

    return false;
}

// Atualiza a aparência da barra e das etapas.
function atualizarProgresso() {
    document.querySelectorAll(".etapa-progresso").forEach(elemento => {
        const numero = Number(elemento.dataset.etapa);

        elemento.classList.toggle(
            "ativa",
            numero === etapaAtual
        );

        elemento.classList.toggle(
            "concluida",
            numero < etapaAtual
        );

        const numeroElemento = elemento.querySelector(".numero-etapa");

        if (numero < etapaAtual) {
            numeroElemento.textContent = "✓";
        } else {
            numeroElemento.textContent = String(numero);
        }
    });

    document.getElementById("barra-progresso-preenchida")
        .style.width = `${etapaAtual * 25}%`;
}

// Mostra a etapa atual.
function mostrarEtapa() {
    etapas.forEach((etapa, indice) => {
        etapa.hidden = indice + 1 !== etapaAtual;
    });

    botaoVoltar.disabled = etapaAtual === 1;

    botaoAvancar.textContent =
        etapaAtual === 3 ? "Revisar agendamento →" : "Continuar →";

    atualizarProgresso();
    atualizarBotaoAvancar();

    limparMensagem();

    if (etapaAtual === 3) {
        gerarCalendario();
    }

    if (etapaAtual === 4) {
        renderizarResumo();
    }
}

// Controla o botão continuar.
function atualizarBotaoAvancar() {
    botaoAvancar.disabled = !podeAvancar() || enviando;
}

// Avança para a próxima etapa.
botaoAvancar.addEventListener("click", () => {
    if (!podeAvancar() || enviando) return;

    if (etapaAtual < 3) {
        etapaAtual++;
        mostrarEtapa();
        return;
    }

    if (etapaAtual === 3) {
        etapaAtual = 4;
        mostrarEtapa();
    }
});

// Volta para a etapa anterior.
botaoVoltar.addEventListener("click", () => {
    if (etapaAtual <= 1 || enviando) return;

    etapaAtual--;
    mostrarEtapa();
});

// ==========================================
// CONFIRMAÇÃO DO AGENDAMENTO
// ==========================================

// Ativa o estado de carregamento do botão.
function alterarCarregamento(ativo) {
    enviando = ativo;

    botaoAvancar.disabled = ativo;

    if (ativo) {
        botaoAvancar.textContent = "Confirmando...";
    } else {
        botaoAvancar.textContent = "Confirmar agendamento ✓";
    }

    botaoVoltar.disabled = ativo;
}

// Exibe a tela de sucesso.
function mostrarSucesso() {
    etapas.forEach(etapa => {
        etapa.hidden = true;
    });

    document.getElementById("navegacao-etapas").hidden = true;

    document.querySelector(".progresso-container").hidden = true;

    const tela = document.getElementById("tela-sucesso");
    tela.hidden = false;

    const resumo = document.getElementById("resumo-sucesso");

    resumo.replaceChildren();

    const itens = [
        ["Serviço", servicoSelecionado.nome],
        ["Profissional", profissionalSelecionado.nome],
        ["Data", dataParaExibicao(dataSelecionada)],
        ["Horário", horarioSelecionado],
        ["Valor", formatarMoeda(servicoSelecionado.preco)]
    ];

    itens.forEach(([titulo, valor]) => {
        const paragrafo = criarElemento("p");

        paragrafo.appendChild(
            criarElemento("strong", "", `${titulo}: `)
        );

        paragrafo.appendChild(
            document.createTextNode(valor)
        );

        resumo.appendChild(paragrafo);
    });

    window.scrollTo({
        top: 0,
        behavior: "smooth"
    });
}

// Envia os dados para o backend.
async function confirmarAgendamento() {
    if (enviando || !podeAvancar() || etapaAtual !== 4) return;

    limparMensagem();

    alterarCarregamento(true);

    const observacao = document
        .getElementById("observacao")
        .value.trim();

    const dados = {
        profissional_id: profissionalSelecionado.id,
        servico_id: servicoSelecionado.id,
        data_hora_inicio: montarDataHora(
            dataSelecionada,
            horarioSelecionado
        ),
        observacao: observacao
    };

    try {
        await apiFetch("/agendamentos", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(dados)
        });

        mostrarToast("Agendamento realizado com sucesso!");

        mostrarSucesso();

    } catch (erro) {
        const status = obterStatusErro(erro);

        // O horário pode ter sido ocupado por outra pessoa.
        if (
            status === 409 ||
            /(^|\D)409(\D|$)|conflito|horário.*ocupado/i.test(erro.message || "")
        ) {
            mostrarMensagem(
                "Ops! Esse horário acabou de ser ocupado por outra pessoa. Escolha outro horário disponível para continuar.",
                true
            );

            // Consulta novamente os horários para atualizar a disponibilidade.
            horarioSelecionado = null;

            await carregarHorarios();

            etapaAtual = 3;
            mostrarEtapa();

            mostrarMensagem(
                "Ops! Esse horário acabou de ser ocupado por outra pessoa. Escolha outro horário disponível para continuar.",
                true
            );

        } else {
            mostrarMensagem(
                erro.message ||
                "Não foi possível concluir o agendamento. Tente novamente."
            );
        }

    } finally {
        alterarCarregamento(false);
        atualizarBotaoAvancar();
    }
}

// No quarto passo, o botão confirma em vez de avançar.
botaoAvancar.addEventListener("click", () => {
    if (etapaAtual === 4) {
        confirmarAgendamento();
    }
});

// ==========================================
// SAIR DA CONTA
// ==========================================

document.getElementById("botao-sair").addEventListener("click", () => {
    localStorage.removeItem("agendapro_token");
    window.location.replace("index.html");
});

// ==========================================
// INICIALIZAÇÃO
// ==========================================

async function iniciar() {
    const autenticado = await verificarUsuario();

    if (!autenticado) return;

    try {
        // Busca serviços e profissionais da API.
        const resultados = await Promise.all([
            apiFetch("/servicos"),
            apiFetch("/profissionais")
        ]);

        if (!Array.isArray(resultados[0]) ||
            !Array.isArray(resultados[1])) {
            throw new Error("Não foi possível carregar os dados do agendamento.");
        }

        servicos = resultados[0];
        profissionais = resultados[1];

        listaServicos.replaceChildren();

        if (servicos.length === 0) {
            listaServicos.appendChild(
                criarElemento(
                    "p",
                    "carregando-texto",
                    "Nenhum serviço disponível no momento."
                )
            );

            botaoAvancar.disabled = true;
            return;
        }

        servicos.forEach(servico => {
            listaServicos.appendChild(criarCardServico(servico));
        });

        mostrarEtapa();

    } catch (erro) {
        mostrarMensagem(
            erro.message || "Erro ao carregar os dados. Atualize a página para tentar novamente."
        );

        listaServicos.replaceChildren(
            criarElemento(
                "p",
                "carregando-texto",
                "Não foi possível carregar os serviços e profissionais."
            )
        );
    }
}

iniciar();
