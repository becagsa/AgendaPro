
import {
    apiFetch,
    formatarData,
    mostrarToast
} from "./api.js";

// Elementos da página.
const lista = document.getElementById("lista-agendamentos");
const proximoConteudo = document.getElementById("proximo-conteudo");

const abaProximos = document.getElementById("aba-proximos");
const abaHistorico = document.getElementById("aba-historico");

const modalRemarcar = document.getElementById("modal-remarcar");
const modalConfirmar = document.getElementById("modal-confirmar");

const formRemarcar = document.getElementById("form-remarcar");

let usuarioAtual = null;
let agendamentos = [];
let agendamentoSelecionado = null;
let acaoConfirmacao = null;
let abaAtual = "proximos";

// Normaliza os status recebidos da API.
function normalizarStatus(status) {
    return String(status || "").toLowerCase().trim();
}

// Verifica se o compromisso já terminou ou foi cancelado.
function estaNoHistorico(agendamento) {
    const status = normalizarStatus(agendamento.status);
    const data = new Date(agendamento.data_hora_inicio);

    return (
        status === "concluido" ||
        status === "concluído" ||
        status === "cancelado" ||
        !Number.isNaN(data.getTime()) && data < new Date()
    );
}

// Verifica se o agendamento ainda pode ser alterado.
function podeGerenciar(agendamento) {
    const status = normalizarStatus(agendamento.status);
    const data = new Date(agendamento.data_hora_inicio);

    return (
        status !== "cancelado" &&
        status !== "concluido" &&
        status !== "concluído" &&
        !Number.isNaN(data.getTime()) &&
        data > new Date()
    );
}

// Cria elementos sem utilizar innerHTML.
function criarElemento(tag, classe, texto = "") {
    const elemento = document.createElement(tag);

    if (classe) elemento.className = classe;

    if (texto) elemento.textContent = texto;

    return elemento;
}

// Cria ícones SVG com segurança.
function criarIcone(tipo) {
    const svg = document.createElementNS(
        "http://www.w3.org/2000/svg",
        "svg"
    );

    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", "none");
    svg.setAttribute("aria-hidden", "true");

    const caminho = document.createElementNS(
        "http://www.w3.org/2000/svg",
        "path"
    );

    const caminhos = {
        calendario: "M3 5H21V21H3Z M8 3V7 M16 3V7 M3 10H21",
        relogio: "M12 22A10 10 0 1 0 12 2A10 10 0 0 0 12 22 M12 6V12L16 14",
        profissional: "M20 21V19A4 4 0 0 0 16 15H8A4 4 0 0 0 4 19V21 M12 11A4 4 0 1 0 12 3A4 4 0 0 0 12 11Z"
    };

    caminho.setAttribute("d", caminhos[tipo] || caminhos.calendario);
    caminho.setAttribute("stroke", "currentColor");
    caminho.setAttribute("stroke-width", "1.8");
    caminho.setAttribute("stroke-linecap", "round");
    caminho.setAttribute("stroke-linejoin", "round");

    svg.appendChild(caminho);

    return svg;
}

// Formata a data para exibição.
function formatarDataCurta(data) {
    const valor = new Date(data);

    if (Number.isNaN(valor.getTime())) return "Data indisponível";

    return new Intl.DateTimeFormat("pt-BR", {
        day: "2-digit",
        month: "long",
        year: "numeric"
    }).format(valor);
}

// Extrai o horário do agendamento.
function extrairHorario(data) {
    const valor = new Date(data);

    if (Number.isNaN(valor.getTime())) return "--:--";

    return new Intl.DateTimeFormat("pt-BR", {
        hour: "2-digit",
        minute: "2-digit"
    }).format(valor);
}

// Calcula quantos dias faltam para o compromisso.
function calcularDias(data) {
    const agora = new Date();
    const destino = new Date(data);

    if (Number.isNaN(destino.getTime())) return null;

    const diferenca = destino.getTime() - agora.getTime();

    if (diferenca <= 0) return 0;

    return Math.ceil(diferenca / (1000 * 60 * 60 * 24));
}

// Define o texto do status.
function textoStatus(status) {
    const valor = normalizarStatus(status);

    if (valor === "concluido" || valor === "concluído") {
        return "Concluído";
    }

    if (valor === "cancelado") {
        return "Cancelado";
    }

    if (valor === "agendado") {
        return "Agendado";
    }

    return status || "Indefinido";
}

// Define a aparência do status.
function classeStatus(status) {
    const valor = normalizarStatus(status);

    if (valor === "concluido" || valor === "concluído") {
        return "badge-concluido";
    }

    if (valor === "cancelado") {
        return "badge-cancelado";
    }

    return "badge-agendado";
}

// Cria o badge do status.
function criarBadge(status) {
    return criarElemento(
        "span",
        `badge-status ${classeStatus(status)}`,
        textoStatus(status)
    );
}

// Separa os compromissos futuros e o histórico.
function separarAgendamentos() {
    const proximos = agendamentos
        .filter(item => !estaNoHistorico(item))
        .sort((a, b) => {
            return new Date(a.data_hora_inicio) -
                new Date(b.data_hora_inicio);
        });

    const historico = agendamentos
        .filter(estaNoHistorico)
        .sort((a, b) => {
            return new Date(b.data_hora_inicio) -
                new Date(a.data_hora_inicio);
        });

    return { proximos, historico };
}

// Exibe os dados do usuário.
function mostrarUsuario(usuario) {
    const nome = usuario.nome || "Cliente";

    document.getElementById("nome-cliente").textContent = nome;
    document.getElementById("menu-nome").textContent = nome;

    document.getElementById("avatar-usuario").textContent =
        nome.charAt(0).toUpperCase();
}

// Monta o card de destaque.
function renderizarProximo(proximos) {
    proximoConteudo.replaceChildren();

    if (proximos.length === 0) {
        const vazio = criarElemento(
            "div",
            "destaque-vazio",
            "Você ainda não possui compromissos futuros. Que tal reservar seu próximo horário?"
        );

        const link = criarElemento("a", "", "Agendar agora →");
        link.href = "agendar.html";

        vazio.appendChild(document.createElement("br"));
        vazio.appendChild(link);

        proximoConteudo.appendChild(vazio);
        return;
    }

    const proximo = proximos[0];
    const corpo = criarElemento("div", "destaque-corpo");

    const informacoes = criarElemento("div", "destaque-informacoes");

    informacoes.appendChild(
        criarElemento(
            "h3",
            "destaque-servico",
            proximo.servico?.nome || "Serviço"
        )
    );

    informacoes.appendChild(
        criarElemento(
            "p",
            "destaque-profissional",
            `Com ${proximo.profissional?.nome || "Profissional"}`
        )
    );

    const detalhes = criarElemento("div", "destaque-detalhes");

    const data = criarElemento("div", "destaque-detalhe");
    data.appendChild(criarIcone("calendario"));
    data.appendChild(
        criarElemento("span", "", formatarDataCurta(proximo.data_hora_inicio))
    );

    const horario = criarElemento("div", "destaque-detalhe");
    horario.appendChild(criarIcone("relogio"));
    horario.appendChild(
        criarElemento("span", "", extrairHorario(proximo.data_hora_inicio))
    );

    detalhes.append(data, horario);
    informacoes.appendChild(detalhes);

    const dias = calcularDias(proximo.data_hora_inicio);

    const contagem = criarElemento("div", "contagem-regressiva");

    contagem.appendChild(
        criarElemento(
            "strong",
            "",
            dias === 0 ? "Hoje" : String(dias)
        )
    );

    if (dias !== 0) {
        contagem.appendChild(
            criarElemento("span", "", dias === 1 ? "dia restante" : "dias restantes")
        );
    } else {
        contagem.appendChild(
            criarElemento("span", "", "Seu compromisso é hoje!")
        );
    }

    corpo.append(informacoes, contagem);
    proximoConteudo.appendChild(corpo);
}

// Cria um card de agendamento.
function criarCard(agendamento) {
    const card = criarElemento("article", "card-agendamento");

    const informacoes = criarElemento("div", "card-info");

    const topo = criarElemento("div", "card-info-topo");

    topo.appendChild(
        criarElemento(
            "h3",
            "",
            agendamento.servico?.nome || "Serviço"
        )
    );

    topo.appendChild(criarBadge(agendamento.status));

    informacoes.appendChild(topo);

    informacoes.appendChild(
        criarElemento(
            "p",
            "card-profissional",
            `Profissional: ${agendamento.profissional?.nome || "Não informado"}`
        )
    );

    const detalhes = criarElemento("div", "card-detalhes");

    const data = criarElemento("span");
    data.appendChild(criarIcone("calendario"));
    data.appendChild(
        document.createTextNode(
            formatarData(agendamento.data_hora_inicio)
        )
    );

    const horario = criarElemento("span");
    horario.appendChild(criarIcone("relogio"));
    horario.appendChild(
        document.createTextNode(
            extrairHorario(agendamento.data_hora_inicio)
        )
    );

    detalhes.append(data, horario);
    informacoes.appendChild(detalhes);

    card.appendChild(informacoes);

    // Ações disponíveis somente para agendamentos futuros.
    if (podeGerenciar(agendamento)) {
        const acoes = criarElemento("div", "card-acoes");

        const remarcar = criarElemento(
            "button",
            "botao-acao",
            "Remarcar"
        );

        remarcar.type = "button";
        remarcar.dataset.acao = "remarcar";
        remarcar.dataset.id = String(agendamento.id);
        remarcar.setAttribute(
            "aria-label",
            `Remarcar ${agendamento.servico?.nome || "agendamento"}`
        );

        const cancelar = criarElemento(
            "button",
            "botao-acao cancelar",
            "Cancelar"
        );

        cancelar.type = "button";
        cancelar.dataset.acao = "cancelar";
        cancelar.dataset.id = String(agendamento.id);
        cancelar.setAttribute(
            "aria-label",
            `Cancelar ${agendamento.servico?.nome || "agendamento"}`
        );

        acoes.append(remarcar, cancelar);
        card.appendChild(acoes);
    }

    return card;
}

// Desenha o estado vazio com uma ilustração SVG.
function criarEstadoVazio(historico) {
    const estado = criarElemento("div", "estado-vazio");

    const svg = document.createElementNS(
        "http://www.w3.org/2000/svg",
        "svg"
    );

    svg.setAttribute("viewBox", "0 0 120 100");
    svg.setAttribute("fill", "none");
    svg.setAttribute("aria-hidden", "true");

    const elementos = [
        {
            tag: "rect",
            attrs: {
                x: "25", y: "12", width: "70", height: "76",
                rx: "10", fill: "#DBEAFE", stroke: "#2563EB",
                "stroke-width": "2"
            }
        },
        {
            tag: "path",
            attrs: {
                d: "M25 35H95",
                stroke: "#2563EB",
                "stroke-width": "3"
            }
        },
        {
            tag: "path",
            attrs: {
                d: "M42 7V19M78 7V19",
                stroke: "#2563EB",
                "stroke-width": "4",
                "stroke-linecap": "round"
            }
        },
        {
            tag: "path",
            attrs: {
                d: "M42 52L52 62L76 43",
                stroke: "#16A34A",
                "stroke-width": "4",
                "stroke-linecap": "round",
                "stroke-linejoin": "round"
            }
        }
    ];

    elementos.forEach(item => {
        const elemento = document.createElementNS(
            "http://www.w3.org/2000/svg",
            item.tag
        );

        Object.entries(item.attrs).forEach(([chave, valor]) => {
            elemento.setAttribute(chave, valor);
        });

        svg.appendChild(elemento);
    });

    estado.appendChild(svg);

    estado.appendChild(
        criarElemento(
            "h3",
            "",
            historico ? "Seu histórico está vazio" : "Nenhum agendamento por aqui!"
        )
    );

    estado.appendChild(
        criarElemento(
            "p",
            "",
            historico
                ? "Quando seus compromissos forem concluídos ou cancelados, eles aparecerão aqui."
                : "Você ainda não tem horários reservados. Escolha um serviço e agende seu próximo compromisso."
        )
    );

    if (!historico) {
        const link = criarElemento(
            "a",
            "botao botao-primario",
            "Novo agendamento"
        );

        link.href = "agendar.html";
        estado.appendChild(link);
    }

    return estado;
}

// Atualiza os cards da aba selecionada.
function renderizarLista() {
    lista.replaceChildren();

    const { proximos, historico } = separarAgendamentos();

    document.getElementById("contador-proximos").textContent =
        proximos.length;

    document.getElementById("contador-historico").textContent =
        historico.length;

    renderizarProximo(proximos);

    const itens = abaAtual === "proximos" ? proximos : historico;

    if (itens.length === 0) {
        lista.appendChild(criarEstadoVazio(abaAtual === "historico"));
        return;
    }

    itens.forEach(agendamento => {
        lista.appendChild(criarCard(agendamento));
    });
}

// Alterna entre as abas.
function trocarAba(tipo) {
    abaAtual = tipo;

    const proximos = tipo === "proximos";

    abaProximos.classList.toggle("ativa", proximos);
    abaHistorico.classList.toggle("ativa", !proximos);

    abaProximos.setAttribute("aria-selected", String(proximos));
    abaHistorico.setAttribute("aria-selected", String(!proximos));

    renderizarLista();
}

abaProximos.addEventListener("click", () => trocarAba("proximos"));
abaHistorico.addEventListener("click", () => trocarAba("historico"));

// Consulta os dados do cliente e seus agendamentos.
async function carregarPainel() {
    try {
        if (!localStorage.getItem("agendapro_token")) {
            window.location.replace("index.html");
            return;
        }

        const usuario = await apiFetch("/auth/me");

        if (usuario.perfil !== "cliente") {
            if (usuario.perfil === "admin") {
                window.location.replace("admin-agenda.html");
            } else {
                localStorage.removeItem("agendapro_token");
                window.location.replace("index.html");
            }
            return;
        }

        usuarioAtual = usuario;
        mostrarUsuario(usuario);

        const resposta = await apiFetch("/agendamentos");

        if (!Array.isArray(resposta)) {
            throw new Error("Não foi possível carregar seus agendamentos.");
        }

        agendamentos = resposta;

        renderizarLista();

    } catch (erro) {
        mostrarErroCarregamento(erro.message);
    }
}

// Mostra uma mensagem se ocorrer falha na consulta.
function mostrarErroCarregamento(mensagem) {
    lista.replaceChildren();
    proximoConteudo.replaceChildren();

    const erro = criarElemento(
        "div",
        "estado-vazio"
    );

    erro.appendChild(criarElemento("h3", "", "Não foi possível carregar seus horários."));
    erro.appendChild(criarElemento("p", "", mensagem));

    const tentar = criarElemento(
        "button",
        "botao botao-primario",
        "Tentar novamente"
    );

    tentar.type = "button";
    tentar.addEventListener("click", carregarPainel);

    erro.appendChild(tentar);

    lista.appendChild(erro);
}

// Busca um agendamento pelo ID.
function buscarAgendamento(id) {
    return agendamentos.find(item => String(item.id) === String(id));
}

// Abre o modal de remarcação.
function abrirRemarcacao(id) {
    const agendamento = buscarAgendamento(id);

    if (!agendamento || !podeGerenciar(agendamento)) {
        mostrarToast("Este agendamento não pode ser remarcado.", "erro");
        return;
    }

    agendamentoSelecionado = agendamento;

    const campoData = document.getElementById("nova-data-hora");
    const erro = document.getElementById("erro-remarcar");

    erro.textContent = "";

    const agora = new Date();

    const ano = agora.getFullYear();
    const mes = String(agora.getMonth() + 1).padStart(2, "0");
    const dia = String(agora.getDate()).padStart(2, "0");
    const hora = String(agora.getHours()).padStart(2, "0");
    const minuto = String(agora.getMinutes()).padStart(2, "0");

    campoData.min = `${ano}-${mes}-${dia}T${hora}:${minuto}`;

    const dataOriginal = new Date(agendamento.data_hora_inicio);

    if (!Number.isNaN(dataOriginal.getTime())) {
        const anoOriginal = dataOriginal.getFullYear();
        const mesOriginal = String(dataOriginal.getMonth() + 1).padStart(2, "0");
        const diaOriginal = String(dataOriginal.getDate()).padStart(2, "0");
        const horaOriginal = String(dataOriginal.getHours()).padStart(2, "0");
        const minutoOriginal = String(dataOriginal.getMinutes()).padStart(2, "0");

        campoData.value = `${anoOriginal}-${mesOriginal}-${diaOriginal}T${horaOriginal}:${minutoOriginal}`;
    }

    modalRemarcar.showModal();
}

// Abre a confirmação de cancelamento.
function abrirConfirmacao(id) {
    const agendamento = buscarAgendamento(id);

    if (!agendamento || !podeGerenciar(agendamento)) {
        mostrarToast("Este agendamento não pode ser cancelado.", "erro");
        return;
    }

    agendamentoSelecionado = agendamento;
    acaoConfirmacao = "cancelar";

    document.getElementById("titulo-confirmacao").textContent =
        "Cancelar agendamento?";

    document.getElementById("texto-confirmacao").textContent =
        `Deseja realmente cancelar o serviço ${agendamento.servico?.nome || "selecionado"}? Essa ação não poderá ser desfeita.`;

    document.querySelector("#botao-confirmar-acao .texto-botao").textContent =
        "Sim, cancelar";

    modalConfirmar.showModal();
}

// Eventos dos botões dos cards.
lista.addEventListener("click", evento => {
    const botao = evento.target.closest("[data-acao]");

    if (!botao) return;

    const id = botao.dataset.id;

    if (botao.dataset.acao === "remarcar") {
        abrirRemarcacao(id);
    }

    if (botao.dataset.acao === "cancelar") {
        abrirConfirmacao(id);
    }
});

// Fecha os modais.
document.querySelectorAll("[data-fechar]").forEach(botao => {
    botao.addEventListener("click", () => {
        const modal = document.getElementById(botao.dataset.fechar);
        modal.close();
    });
});

// Fecha modal ao clicar fora do conteúdo.
[modalRemarcar, modalConfirmar].forEach(modal => {
    modal.addEventListener("click", evento => {
        if (evento.target === modal) {
            modal.close();
        }
    });
});

// Envia a remarcação para a API.
formRemarcar.addEventListener("submit", async evento => {
    evento.preventDefault();

    if (!agendamentoSelecionado) return;

    const campo = document.getElementById("nova-data-hora");
    const erro = document.getElementById("erro-remarcar");
    const botao = document.getElementById("botao-confirmar-remarcacao");

    const novaData = new Date(campo.value);

    erro.textContent = "";

    if (!campo.value || Number.isNaN(novaData.getTime())) {
        erro.textContent = "Informe uma data e horário válidos.";
        return;
    }

    if (novaData <= new Date()) {
        erro.textContent = "Escolha uma data e horário futuros.";
        return;
    }

    // Mantém o horário local selecionado.
    const dataHora = `${campo.value}:00`;

    botao.disabled = true;
    botao.classList.add("carregando");

    try {
        await apiFetch(`/agendamentos/${agendamentoSelecionado.id}`, {
            method: "PATCH",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                data_hora_inicio: dataHora
            })
        });

        modalRemarcar.close();
        mostrarToast("Agendamento remarcado com sucesso!");

        await carregarPainel();

    } catch (erroApi) {
        erro.textContent = erroApi.message;
    } finally {
        botao.disabled = false;
        botao.classList.remove("carregando");
    }
});

// Executa o cancelamento após a confirmação.
document.getElementById("botao-confirmar-acao")
    .addEventListener("click", async () => {

        if (!agendamentoSelecionado || acaoConfirmacao !== "cancelar") {
            return;
        }

        const botao = document.getElementById("botao-confirmar-acao");

        botao.disabled = true;
        botao.classList.add("carregando");

        try {
            await apiFetch(
                `/agendamentos/${agendamentoSelecionado.id}/cancelar`,
                {
                    method: "POST"
                }
            );

            modalConfirmar.close();

            mostrarToast("Agendamento cancelado com sucesso!");

            await carregarPainel();

        } catch (erro) {
            mostrarToast(erro.message, "erro");
        } finally {
            botao.disabled = false;
            botao.classList.remove("carregando");
            agendamentoSelecionado = null;
            acaoConfirmacao = null;
        }
    });

// Encerra a sessão.
document.getElementById("botao-sair").addEventListener("click", () => {
    localStorage.removeItem("agendapro_token");
    window.location.replace("index.html");
});

// Inicializa a tela.
carregarPainel();
