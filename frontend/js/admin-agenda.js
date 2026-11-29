
import { apiFetch, formatarData, mostrarToast } from "./api.js";

// Elementos da página
const nomeAdmin = document.getElementById("nome-admin");
const botaoSair = document.getElementById("botao-sair");

const totalHoje = document.getElementById("total-hoje");
const totalProximos = document.getElementById("total-proximos");
const totalCancelados = document.getElementById("total-cancelados");

const filtroData = document.getElementById("filtro-data");
const filtroProfissional = document.getElementById("filtro-profissional");
const filtroStatus = document.getElementById("filtro-status");
const botaoLimparFiltros = document.getElementById("limpar-filtros");

const corpoTabela = document.getElementById("corpo-tabela-agenda");
const contadorAgendamentos = document.getElementById("contador-agendamentos");
const agendaVazia = document.getElementById("agenda-vazia");
const mensagemGeral = document.getElementById("mensagem-geral-agenda");

// Modal de exclusão
const modalExcluir = document.getElementById("modal-excluir-agendamento");
const textoExcluir = document.getElementById("texto-excluir-agendamento");
const erroExcluir = document.getElementById("erro-excluir-agendamento");
const botaoCancelarExclusao = document.getElementById("cancelar-exclusao-agenda");
const botaoConfirmarExclusao = document.getElementById("confirmar-exclusao-agenda");

// Dados e controles
let agendamentos = [];
let profissionais = [];
let agendamentoExcluindo = null;
let excluindo = false;

// Retorna a data no formato AAAA-MM-DD usando o horário local
function obterDataLocal(data) {
    const ano = data.getFullYear();
    const mes = String(data.getMonth() + 1).padStart(2, "0");
    const dia = String(data.getDate()).padStart(2, "0");

    return `${ano}-${mes}-${dia}`;
}

// Converte a data do agendamento para um objeto Date
function converterData(valor) {
    if (!valor) {
        return null;
    }

    const data = new Date(valor);

    if (Number.isNaN(data.getTime())) {
        return null;
    }

    return data;
}

// Verifica o acesso do administrador
async function iniciarPagina() {
    const token = localStorage.getItem("agendapro_token");

    if (!token) {
        window.location.href = "index.html";
        return;
    }

    try {
        const usuario = await apiFetch("/auth/me");

        if (usuario.perfil !== "admin") {
            window.location.href = "painel.html";
            return;
        }

        nomeAdmin.textContent = usuario.nome || "Administrador";

        await Promise.all([
            carregarProfissionais(),
            carregarAgendamentos()
        ]);
    } catch (erro) {
        mostrarErro(
            erro.message || "Não foi possível carregar a agenda."
        );
    }
}

// Busca os profissionais para o filtro
async function carregarProfissionais() {
    const resposta = await apiFetch("/profissionais");

    profissionais = Array.isArray(resposta) ? resposta : [];

    filtroProfissional.replaceChildren();

    const opcaoTodos = document.createElement("option");
    opcaoTodos.value = "";
    opcaoTodos.textContent = "Todos os profissionais";
    filtroProfissional.appendChild(opcaoTodos);

    profissionais.forEach((profissional) => {
        const opcao = document.createElement("option");

        opcao.value = profissional.id;
        opcao.textContent = profissional.nome;

        filtroProfissional.appendChild(opcao);
    });
}

// Busca todos os agendamentos
async function carregarAgendamentos() {
    mensagemGeral.hidden = true;

    corpoTabela.replaceChildren();

    const carregando = document.createElement("tr");
    const celula = document.createElement("td");

    celula.colSpan = 6;
    celula.textContent = "Carregando agendamentos...";

    carregando.appendChild(celula);
    corpoTabela.appendChild(carregando);

    try {
        const resposta = await apiFetch("/agendamentos");

        agendamentos = Array.isArray(resposta) ? resposta : [];

        atualizarCardsResumo();
        renderizarTabela();
    } catch (erro) {
        corpoTabela.replaceChildren();

        mostrarErro(
            erro.message || "Não foi possível carregar os agendamentos."
        );
    }
}

// Atualiza os três cards do topo
function atualizarCardsResumo() {
    const hoje = obterDataLocal(new Date());

    const limite = new Date();
    limite.setHours(0, 0, 0, 0);
    limite.setDate(limite.getDate() + 7);

    const dataLimite = obterDataLocal(limite);

    const quantidadeHoje = agendamentos.filter((agendamento) => {
        const data = converterData(agendamento.data_hora_inicio);

        return data && obterDataLocal(data) === hoje;
    }).length;

    const quantidadeProximos = agendamentos.filter((agendamento) => {
        const data = converterData(agendamento.data_hora_inicio);
        const status = normalizarStatus(agendamento.status);

        return (
            data &&
            obterDataLocal(data) >= hoje &&
            obterDataLocal(data) <= dataLimite &&
            status !== "cancelado" &&
            status !== "concluido"
        );
    }).length;

    const quantidadeCancelados = agendamentos.filter((agendamento) => {
        return normalizarStatus(agendamento.status) === "cancelado";
    }).length;

    totalHoje.textContent = quantidadeHoje;
    totalProximos.textContent = quantidadeProximos;
    totalCancelados.textContent = quantidadeCancelados;
}

// Padroniza os status recebidos da API
function normalizarStatus(status) {
    const valor = String(status || "").toLowerCase();

    if (valor === "concluído" || valor === "concluido") {
        return "concluido";
    }

    if (valor === "cancelado") {
        return "cancelado";
    }

    return "agendado";
}

// Retorna o texto que será mostrado na tabela
function textoStatus(status) {
    const statusNormalizado = normalizarStatus(status);

    const textos = {
        agendado: "Agendado",
        concluido: "Concluído",
        cancelado: "Cancelado"
    };

    return textos[statusNormalizado];
}

// Aplica os filtros e monta a tabela
function renderizarTabela() {
    corpoTabela.replaceChildren();

    const dataSelecionada = filtroData.value;
    const profissionalSelecionado = filtroProfissional.value;
    const statusSelecionado = filtroStatus.value;

    const filtrados = agendamentos.filter((agendamento) => {
        const data = converterData(agendamento.data_hora_inicio);

        const correspondeData =
            !dataSelecionada ||
            (data && obterDataLocal(data) === dataSelecionada);

        const correspondeProfissional =
            !profissionalSelecionado ||
            String(agendamento.profissional?.id) === profissionalSelecionado;

        const correspondeStatus =
            !statusSelecionado ||
            normalizarStatus(agendamento.status) === statusSelecionado;

        return (
            correspondeData &&
            correspondeProfissional &&
            correspondeStatus
        );
    });

    // Ordena os horários do mais próximo para o mais distante
    filtrados.sort((a, b) => {
        const dataA = converterData(a.data_hora_inicio);
        const dataB = converterData(b.data_hora_inicio);

        return (dataA?.getTime() || 0) - (dataB?.getTime() || 0);
    });

    contadorAgendamentos.textContent =
        `${filtrados.length} agendamento(s) encontrado(s)`;

    agendaVazia.hidden = filtrados.length > 0;

    filtrados.forEach((agendamento) => {
        const linha = document.createElement("tr");

        // Cliente
        const colunaCliente = document.createElement("td");
        colunaCliente.textContent =
            agendamento.usuario?.nome || "Cliente não informado";

        // Serviço
        const colunaServico = document.createElement("td");
        colunaServico.textContent =
            agendamento.servico?.nome || "Serviço não informado";

        // Profissional
        const colunaProfissional = document.createElement("td");
        colunaProfissional.textContent =
            agendamento.profissional?.nome || "Não informado";

        // Horário
        const colunaHorario = document.createElement("td");
        const data = converterData(agendamento.data_hora_inicio);

        colunaHorario.textContent = data
            ? formatarData(data)
            : "Data não informada";

        // Status editável
        const colunaStatus = document.createElement("td");
        const seletorStatus = document.createElement("select");

        seletorStatus.className = "status-agendamento-select";
        seletorStatus.setAttribute(
            "aria-label",
            `Status do agendamento de ${agendamento.usuario?.nome || "cliente"}`
        );

        const opcoesStatus = [
            { valor: "agendado", texto: "Agendado" },
            { valor: "concluido", texto: "Concluído" },
            { valor: "cancelado", texto: "Cancelado" }
        ];

        opcoesStatus.forEach((opcao) => {
            const elemento = document.createElement("option");

            elemento.value = opcao.valor;
            elemento.textContent = opcao.texto;

            seletorStatus.appendChild(elemento);
        });

        seletorStatus.value = normalizarStatus(agendamento.status);

        seletorStatus.addEventListener("change", () => {
            alterarStatus(agendamento, seletorStatus);
        });

        colunaStatus.appendChild(seletorStatus);

        // Ação de excluir
        const colunaAcoes = document.createElement("td");

        const botaoExcluir = document.createElement("button");
        botaoExcluir.type = "button";
        botaoExcluir.className = "botao-excluir-agendamento";
        botaoExcluir.textContent = "Excluir";

        botaoExcluir.setAttribute(
            "aria-label",
            `Excluir agendamento de ${agendamento.usuario?.nome || "cliente"}`
        );

        botaoExcluir.addEventListener("click", () => {
            abrirConfirmacaoExclusao(agendamento);
        });

        colunaAcoes.appendChild(botaoExcluir);

        linha.append(
            colunaCliente,
            colunaServico,
            colunaProfissional,
            colunaHorario,
            colunaStatus,
            colunaAcoes
        );

        corpoTabela.appendChild(linha);
    });
}

// Atualiza o status do agendamento na API
async function alterarStatus(agendamento, seletor) {
    const statusAnterior = normalizarStatus(agendamento.status);
    const novoStatus = seletor.value;

    if (novoStatus === statusAnterior) {
        return;
    }

    seletor.disabled = true;

    try {
        await apiFetch(`/agendamentos/${agendamento.id}/status`, {
            method: "PATCH",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                status: novoStatus
            })
        });

        agendamento.status = novoStatus;

        atualizarCardsResumo();
        mostrarToast("Status atualizado com sucesso!");
    } catch (erro) {
        // Retorna o seletor ao status anterior caso ocorra um erro.
        seletor.value = statusAnterior;

        mostrarErro(
            erro.message || "Não foi possível atualizar o status."
        );
    } finally {
        seletor.disabled = false;
    }
}

// Abre a confirmação de exclusão
function abrirConfirmacaoExclusao(agendamento) {
    agendamentoExcluindo = agendamento;

    erroExcluir.textContent = "";
    erroExcluir.hidden = true;

    textoExcluir.textContent =
        `Deseja excluir o agendamento de ${agendamento.usuario?.nome || "este cliente"}?`;

    modalExcluir.showModal();
}

// Exclui o agendamento após a confirmação
async function excluirAgendamento() {
    if (!agendamentoExcluindo || excluindo) {
        return;
    }

    excluindo = true;
    botaoConfirmarExclusao.disabled = true;
    botaoConfirmarExclusao.textContent = "Excluindo...";

    erroExcluir.hidden = true;

    try {
        await apiFetch(`/agendamentos/${agendamentoExcluindo.id}`, {
            method: "DELETE"
        });

        modalExcluir.close();
        agendamentoExcluindo = null;

        await carregarAgendamentos();

        mostrarToast("Agendamento excluído com sucesso!");
    } catch (erro) {
        erroExcluir.textContent =
            erro.message || "Não foi possível excluir o agendamento.";

        erroExcluir.hidden = false;
    } finally {
        excluindo = false;
        botaoConfirmarExclusao.disabled = false;
        botaoConfirmarExclusao.textContent = "Excluir";
    }
}

// Limpa todos os filtros
function limparFiltros() {
    filtroData.value = "";
    filtroProfissional.value = "";
    filtroStatus.value = "";

    renderizarTabela();
}

// Exibe erros gerais
function mostrarErro(mensagem) {
    mensagemGeral.textContent = mensagem;
    mensagemGeral.hidden = false;
}

// Eventos dos filtros
filtroData.addEventListener("change", renderizarTabela);
filtroProfissional.addEventListener("change", renderizarTabela);
filtroStatus.addEventListener("change", renderizarTabela);

botaoLimparFiltros.addEventListener("click", limparFiltros);

// Eventos do modal
botaoCancelarExclusao.addEventListener("click", () => {
    modalExcluir.close();
    agendamentoExcluindo = null;
});

botaoConfirmarExclusao.addEventListener("click", excluirAgendamento);

modalExcluir.addEventListener("click", (evento) => {
    if (evento.target === modalExcluir) {
        modalExcluir.close();
        agendamentoExcluindo = null;
    }
});

// Sair da conta
botaoSair.addEventListener("click", () => {
    localStorage.removeItem("agendapro_token");
    window.location.href = "index.html";
});

// Inicia a página
iniciarPagina();
