
import { apiFetch, formatarMoeda, mostrarToast } from "./api.js";

// Elementos da página
const corpoTabela = document.getElementById("corpo-tabela-servicos");
const campoBusca = document.getElementById("campo-busca-servico");
const contadorServicos = document.getElementById("contador-servicos");
const mensagemVazia = document.getElementById("mensagem-vazia-servicos");
const mensagemGeral = document.getElementById("mensagem-geral-servicos");

const modalServico = document.getElementById("modal-servico");
const formularioServico = document.getElementById("formulario-servico");
const tituloModal = document.getElementById("titulo-modal-servico");

const modalExcluir = document.getElementById("modal-excluir-servico");
const textoConfirmarExclusao = document.getElementById("texto-confirmar-exclusao");
const erroExcluir = document.getElementById("erro-excluir-servico");

const botaoNovo = document.getElementById("botao-novo-servico");
const botaoFechar = document.getElementById("fechar-modal-servico");
const botaoCancelar = document.getElementById("cancelar-modal-servico");
const botaoSalvar = document.getElementById("salvar-servico");
const botaoCancelarExclusao = document.getElementById("cancelar-exclusao");
const botaoConfirmarExclusao = document.getElementById("confirmar-exclusao");
const botaoSair = document.getElementById("botao-sair");

// Campos do formulário
const campoNome = document.getElementById("nome-servico");
const campoDuracao = document.getElementById("duracao-servico");
const campoPreco = document.getElementById("preco-servico");

// Mensagens de validação
const erroNome = document.getElementById("erro-nome-servico");
const erroDuracao = document.getElementById("erro-duracao-servico");
const erroPreco = document.getElementById("erro-preco-servico");
const erroFormulario = document.getElementById("erro-formulario-servico");

// Dados e controle da tela
let servicos = [];
let servicoEditando = null;
let servicoExcluindo = null;
let salvando = false;
let excluindo = false;

// Verifica o acesso e carrega os dados iniciais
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

        document.getElementById("nome-admin").textContent =
            usuario.nome || "Administrador";

        await carregarServicos();
    } catch (erro) {
        mostrarErroGeral(erro.message || "Não foi possível carregar a página.");
    }
}

// Busca os serviços na API
async function carregarServicos() {
    mensagemGeral.hidden = true;
    corpoTabela.replaceChildren();

    const linhaCarregando = document.createElement("tr");
    const celulaCarregando = document.createElement("td");

    celulaCarregando.colSpan = 4;
    celulaCarregando.textContent = "Carregando serviços...";
    linhaCarregando.appendChild(celulaCarregando);
    corpoTabela.appendChild(linhaCarregando);

    try {
        const resposta = await apiFetch("/servicos");

        servicos = Array.isArray(resposta) ? resposta : [];
        renderizarServicos();
    } catch (erro) {
        corpoTabela.replaceChildren();
        mostrarErroGeral(
            erro.message || "Não foi possível carregar os serviços."
        );
    }
}

// Monta a tabela de acordo com a busca
function renderizarServicos() {
    corpoTabela.replaceChildren();

    const termo = campoBusca.value.trim().toLocaleLowerCase("pt-BR");

    const servicosFiltrados = servicos.filter((servico) =>
        servico.nome.toLocaleLowerCase("pt-BR").includes(termo)
    );

    contadorServicos.textContent =
        `${servicosFiltrados.length} serviço(s) encontrado(s)`;

    mensagemVazia.hidden = servicosFiltrados.length > 0;

    servicosFiltrados.forEach((servico) => {
        const linha = document.createElement("tr");

        const colunaNome = document.createElement("td");
        colunaNome.textContent = servico.nome;

        const colunaDuracao = document.createElement("td");
        colunaDuracao.textContent = `${servico.duracao_min} min`;

        const colunaPreco = document.createElement("td");
        colunaPreco.textContent = formatarMoeda(servico.preco);

        const colunaAcoes = document.createElement("td");
        const grupoAcoes = document.createElement("div");
        grupoAcoes.className = "acoes-servico";

        const botaoEditar = document.createElement("button");
        botaoEditar.type = "button";
        botaoEditar.className = "botao-acao";
        botaoEditar.textContent = "Editar";
        botaoEditar.setAttribute(
            "aria-label",
            `Editar serviço ${servico.nome}`
        );
        botaoEditar.addEventListener("click", () => abrirEdicao(servico));

        const botaoExcluir = document.createElement("button");
        botaoExcluir.type = "button";
        botaoExcluir.className = "botao-acao excluir";
        botaoExcluir.textContent = "Excluir";
        botaoExcluir.setAttribute(
            "aria-label",
            `Excluir serviço ${servico.nome}`
        );
        botaoExcluir.addEventListener("click", () => abrirConfirmacao(servico));

        grupoAcoes.append(botaoEditar, botaoExcluir);
        colunaAcoes.appendChild(grupoAcoes);

        linha.append(
            colunaNome,
            colunaDuracao,
            colunaPreco,
            colunaAcoes
        );

        corpoTabela.appendChild(linha);
    });
}

// Abre o modal para cadastrar um serviço
function abrirCadastro() {
    servicoEditando = null;

    formularioServico.reset();
    limparErrosFormulario();

    tituloModal.textContent = "Novo serviço";
    botaoSalvar.textContent = "Salvar serviço";

    modalServico.showModal();
    campoNome.focus();
}

// Abre o modal preenchido para editar um serviço
function abrirEdicao(servico) {
    servicoEditando = servico;

    formularioServico.reset();
    limparErrosFormulario();

    campoNome.value = servico.nome;
    campoDuracao.value = servico.duracao_min;
    campoPreco.value = servico.preco;

    tituloModal.textContent = "Editar serviço";
    botaoSalvar.textContent = "Salvar alterações";

    modalServico.showModal();
    campoNome.focus();
}

// Fecha o modal de cadastro/edição
function fecharModalServico() {
    modalServico.close();
    formularioServico.reset();
    limparErrosFormulario();
}

// Limpa as mensagens de validação
function limparErrosFormulario() {
    erroNome.textContent = "";
    erroDuracao.textContent = "";
    erroPreco.textContent = "";
    erroFormulario.textContent = "";
    erroFormulario.hidden = true;
}

// Valida os campos antes de enviar
function validarFormulario() {
    limparErrosFormulario();

    let valido = true;

    const nome = campoNome.value.trim();
    const duracao = Number(campoDuracao.value);
    const preco = Number(campoPreco.value);

    if (nome.length < 2) {
        erroNome.textContent = "Informe um nome com pelo menos 2 caracteres.";
        valido = false;
    }

    if (!Number.isInteger(duracao) || duracao < 1 || duracao > 1440) {
        erroDuracao.textContent =
            "Informe uma duração inteira entre 1 e 1440 minutos.";
        valido = false;
    }

    if (!Number.isFinite(preco) || preco <= 0) {
        erroPreco.textContent = "Informe um preço maior que zero.";
        valido = false;
    }

    return valido;
}

// Salva um serviço novo ou atualiza um existente
async function salvarServico(evento) {
    evento.preventDefault();

    if (salvando || !validarFormulario()) {
        return;
    }

    const dados = {
        nome: campoNome.value.trim(),
        duracao_min: Number(campoDuracao.value),
        preco: Number(campoPreco.value)
    };

    const editando = servicoEditando !== null;
    const url = editando
        ? `/servicos/${servicoEditando.id}`
        : "/servicos";

    salvando = true;
    botaoSalvar.disabled = true;
    botaoSalvar.textContent = "Salvando...";

    try {
        await apiFetch(url, {
            method: editando ? "PUT" : "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(dados)
        });

        fecharModalServico();
        await carregarServicos();

        mostrarToast(
            editando
                ? "Serviço atualizado com sucesso!"
                : "Serviço cadastrado com sucesso!"
        );
    } catch (erro) {
        erroFormulario.textContent =
            erro.message || "Não foi possível salvar o serviço.";
        erroFormulario.hidden = false;
    } finally {
        salvando = false;
        botaoSalvar.disabled = false;
        botaoSalvar.textContent = editando
            ? "Salvar alterações"
            : "Salvar serviço";
    }
}

// Abre a confirmação de exclusão
function abrirConfirmacao(servico) {
    servicoExcluindo = servico;
    erroExcluir.textContent = "";
    erroExcluir.hidden = true;

    textoConfirmarExclusao.textContent =
        `Tem certeza de que deseja excluir "${servico.nome}"?`;

    modalExcluir.showModal();
}

// Exclui o serviço depois da confirmação
async function excluirServico() {
    if (!servicoExcluindo || excluindo) {
        return;
    }

    excluindo = true;
    botaoConfirmarExclusao.disabled = true;
    botaoConfirmarExclusao.textContent = "Excluindo...";

    erroExcluir.hidden = true;

    try {
        await apiFetch(`/servicos/${servicoExcluindo.id}`, {
            method: "DELETE"
        });

        modalExcluir.close();
        servicoExcluindo = null;

        await carregarServicos();
        mostrarToast("Serviço excluído com sucesso!");
    } catch (erro) {
        // A mensagem retornada pela API é mostrada ao administrador.
        erroExcluir.textContent =
            erro.message ||
            "Não foi possível excluir o serviço. Verifique se ele está em uso.";

        erroExcluir.hidden = false;
    } finally {
        excluindo = false;
        botaoConfirmarExclusao.disabled = false;
        botaoConfirmarExclusao.textContent = "Excluir";
    }
}

// Exibe erros gerais da página
function mostrarErroGeral(mensagem) {
    mensagemGeral.textContent = mensagem;
    mensagemGeral.hidden = false;
}

// Eventos da página
botaoNovo.addEventListener("click", abrirCadastro);
botaoFechar.addEventListener("click", fecharModalServico);
botaoCancelar.addEventListener("click", fecharModalServico);

formularioServico.addEventListener("submit", salvarServico);

campoBusca.addEventListener("input", renderizarServicos);

botaoCancelarExclusao.addEventListener("click", () => {
    modalExcluir.close();
    servicoExcluindo = null;
});

botaoConfirmarExclusao.addEventListener("click", excluirServico);

// Fecha os modais ao clicar fora da área de conteúdo
modalServico.addEventListener("click", (evento) => {
    if (evento.target === modalServico) {
        fecharModalServico();
    }
});

modalExcluir.addEventListener("click", (evento) => {
    if (evento.target === modalExcluir) {
        modalExcluir.close();
        servicoExcluindo = null;
    }
});

// Sai da conta
botaoSair.addEventListener("click", () => {
    localStorage.removeItem("agendapro_token");
    window.location.href = "index.html";
});

// Inicia a tela
iniciarPagina();
