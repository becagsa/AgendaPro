
import { apiFetch, mostrarToast } from "./api.js";

// Elementos da página
const listaProfissionais = document.getElementById("lista-profissionais");
const campoBusca = document.getElementById("campo-busca-profissional");
const contadorProfissionais = document.getElementById("contador-profissionais");
const mensagemVazia = document.getElementById("mensagem-vazia-profissionais");
const mensagemGeral = document.getElementById("mensagem-geral-profissionais");

// Modal de cadastro e edição
const modalProfissional = document.getElementById("modal-profissional");
const formulario = document.getElementById("formulario-profissional");
const tituloModal = document.getElementById("titulo-modal-profissional");
const campoNome = document.getElementById("nome-profissional");
const campoEspecialidade = document.getElementById("especialidade-profissional");
const campoAtivo = document.getElementById("profissional-ativo");
const selecaoServicos = document.getElementById("selecao-servicos-profissional");

// Modal de exclusão
const modalExcluir = document.getElementById("modal-excluir-profissional");
const textoConfirmarExclusao = document.getElementById(
    "texto-confirmar-exclusao-profissional"
);
const erroExcluir = document.getElementById("erro-excluir-profissional");

// Botões
const botaoNovo = document.getElementById("botao-novo-profissional");
const botaoFechar = document.getElementById("fechar-modal-profissional");
const botaoCancelar = document.getElementById("cancelar-modal-profissional");
const botaoSalvar = document.getElementById("salvar-profissional");
const botaoCancelarExclusao = document.getElementById(
    "cancelar-exclusao-profissional"
);
const botaoConfirmarExclusao = document.getElementById(
    "confirmar-exclusao-profissional"
);
const botaoSair = document.getElementById("botao-sair");

// Mensagens de validação
const erroNome = document.getElementById("erro-nome-profissional");
const erroEspecialidade = document.getElementById("erro-especialidade-profissional");
const erroServicos = document.getElementById("erro-servicos-profissional");
const erroFormulario = document.getElementById("erro-formulario-profissional");

// Dados e controles
let profissionais = [];
let servicos = [];
let profissionalEditando = null;
let profissionalExcluindo = null;
let salvando = false;
let excluindo = false;

// Verifica se o usuário é administrador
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

        await Promise.all([
            carregarServicos(),
            carregarProfissionais()
        ]);
    } catch (erro) {
        mostrarErroGeral(
            erro.message || "Não foi possível carregar a página."
        );
    }
}

// Carrega os serviços disponíveis para seleção
async function carregarServicos() {
    const resposta = await apiFetch("/servicos");

    servicos = Array.isArray(resposta) ? resposta : [];
}

// Carrega os profissionais cadastrados
async function carregarProfissionais() {
    mensagemGeral.hidden = true;
    listaProfissionais.replaceChildren();

    const carregando = document.createElement("p");
    carregando.className = "texto-suave";
    carregando.textContent = "Carregando profissionais...";
    listaProfissionais.appendChild(carregando);

    try {
        const resposta = await apiFetch("/profissionais");

        profissionais = Array.isArray(resposta) ? resposta : [];
        renderizarProfissionais();
    } catch (erro) {
        listaProfissionais.replaceChildren();

        mostrarErroGeral(
            erro.message || "Não foi possível carregar os profissionais."
        );
    }
}

// Renderiza os cards dos profissionais
function renderizarProfissionais() {
    listaProfissionais.replaceChildren();

    const termo = campoBusca.value.trim().toLocaleLowerCase("pt-BR");

    const filtrados = profissionais.filter((profissional) => {
        const nome = (profissional.nome || "").toLocaleLowerCase("pt-BR");
        const especialidade = (profissional.especialidade || "")
            .toLocaleLowerCase("pt-BR");

        return nome.includes(termo) || especialidade.includes(termo);
    });

    contadorProfissionais.textContent =
        `${filtrados.length} profissional(is) encontrado(s)`;

    mensagemVazia.hidden = filtrados.length > 0;

    filtrados.forEach((profissional) => {
        const card = document.createElement("article");
        card.className = "card-profissional-admin";

        // Nome e especialidade
        const topo = document.createElement("div");
        topo.className = "card-profissional-topo";

        const dados = document.createElement("div");
        dados.className = "dados-profissional";

        const nome = document.createElement("h3");
        nome.textContent = profissional.nome;

        const especialidade = document.createElement("p");
        especialidade.textContent = profissional.especialidade;

        dados.append(nome, especialidade);

        // Interruptor de ativação
        const controle = document.createElement("div");
        controle.className = "controle-ativo";

        const textoStatus = document.createElement("span");
        textoStatus.className = "texto-status-profissional";
        textoStatus.textContent = profissional.ativo ? "Ativo" : "Inativo";

        const labelInterruptor = document.createElement("label");
        labelInterruptor.className = "interruptor-profissional";

        const interruptor = document.createElement("input");
        interruptor.type = "checkbox";
        interruptor.checked = Boolean(profissional.ativo);
        interruptor.setAttribute(
            "aria-label",
            `Ativar ou desativar ${profissional.nome}`
        );

        const trilho = document.createElement("span");
        trilho.className = "trilho-interruptor";

        interruptor.addEventListener("change", () => {
            alterarStatusProfissional(
                profissional,
                interruptor,
                textoStatus
            );
        });

        labelInterruptor.append(interruptor, trilho);
        controle.append(textoStatus, labelInterruptor);

        topo.append(dados, controle);

        // Chips dos serviços
        const areaServicos = document.createElement("div");
        areaServicos.className = "card-profissional-servicos";

        const tituloServicos = document.createElement("h4");
        tituloServicos.textContent = "Serviços realizados";

        const chips = document.createElement("div");
        chips.className = "chips-servicos";

        if (Array.isArray(profissional.servicos) && profissional.servicos.length) {
            profissional.servicos.forEach((servico) => {
                const chip = document.createElement("span");
                chip.className = "chip-servico";
                chip.textContent = servico.nome;
                chips.appendChild(chip);
            });
        } else {
            const semServicos = document.createElement("span");
            semServicos.className = "sem-servicos";
            semServicos.textContent = "Nenhum serviço associado.";
            chips.appendChild(semServicos);
        }

        areaServicos.append(tituloServicos, chips);

        // Botões de ação
        const acoes = document.createElement("div");
        acoes.className = "card-profissional-acoes";

        const botaoEditar = document.createElement("button");
        botaoEditar.type = "button";
        botaoEditar.className = "botao-acao-profissional";
        botaoEditar.textContent = "Editar";
        botaoEditar.addEventListener("click", () => {
            abrirEdicao(profissional);
        });

        const botaoExcluir = document.createElement("button");
        botaoExcluir.type = "button";
        botaoExcluir.className = "botao-acao-profissional excluir";
        botaoExcluir.textContent = "Excluir";
        botaoExcluir.addEventListener("click", () => {
            abrirConfirmacaoExclusao(profissional);
        });

        acoes.append(botaoEditar, botaoExcluir);

        card.append(topo, areaServicos, acoes);
        listaProfissionais.appendChild(card);
    });
}

// Atualiza o status ativo/inativo na API
async function alterarStatusProfissional(
    profissional,
    interruptor,
    textoStatus
) {
    const novoStatus = interruptor.checked;

    interruptor.disabled = true;

    try {
        await apiFetch(`/profissionais/${profissional.id}`, {
            method: "PUT",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                nome: profissional.nome,
                especialidade: profissional.especialidade,
                ativo: novoStatus,
                servico_ids: profissional.servicos.map((servico) => servico.id)
            })
        });

        profissional.ativo = novoStatus;
        textoStatus.textContent = novoStatus ? "Ativo" : "Inativo";

        mostrarToast(
            novoStatus
                ? "Profissional ativado!"
                : "Profissional desativado!"
        );
    } catch (erro) {
        // Se falhar, volta o interruptor ao estado anterior.
        interruptor.checked = Boolean(profissional.ativo);

        mostrarErroGeral(
            erro.message || "Não foi possível alterar o status."
        );
    } finally {
        interruptor.disabled = false;
    }
}

// Cria os checkboxes visuais dos serviços
function renderizarCheckboxesServicos(servicosSelecionados = []) {
    selecaoServicos.replaceChildren();

    if (servicos.length === 0) {
        const aviso = document.createElement("p");
        aviso.className = "texto-suave";
        aviso.textContent = "Cadastre serviços antes de associá-los a profissionais.";
        selecaoServicos.appendChild(aviso);
        return;
    }

    const idsSelecionados = servicosSelecionados.map(String);

    servicos.forEach((servico) => {
        const label = document.createElement("label");
        label.className = "checkbox-servico-visual";

        const checkbox = document.createElement("input");
        checkbox.type = "checkbox";
        checkbox.name = "servicos";
        checkbox.value = servico.id;
        checkbox.checked = idsSelecionados.includes(String(servico.id));

        const nome = document.createElement("span");
        nome.textContent = servico.nome;

        label.append(checkbox, nome);
        selecaoServicos.appendChild(label);
    });
}

// Abre o modal para cadastrar
function abrirCadastro() {
    profissionalEditando = null;

    formulario.reset();
    limparErros();

    campoAtivo.checked = true;

    tituloModal.textContent = "Novo profissional";
    botaoSalvar.textContent = "Salvar profissional";

    renderizarCheckboxesServicos();

    modalProfissional.showModal();
    campoNome.focus();
}

// Abre o modal preenchido para editar
function abrirEdicao(profissional) {
    profissionalEditando = profissional;

    formulario.reset();
    limparErros();

    campoNome.value = profissional.nome;
    campoEspecialidade.value = profissional.especialidade;
    campoAtivo.checked = Boolean(profissional.ativo);

    const ids = Array.isArray(profissional.servicos)
        ? profissional.servicos.map((servico) => servico.id)
        : [];

    renderizarCheckboxesServicos(ids);

    tituloModal.textContent = "Editar profissional";
    botaoSalvar.textContent = "Salvar alterações";

    modalProfissional.showModal();
    campoNome.focus();
}

// Recupera os IDs dos serviços marcados
function obterServicosSelecionados() {
    const marcados = selecaoServicos.querySelectorAll(
        'input[name="servicos"]:checked'
    );

    return Array.from(marcados, (checkbox) => Number(checkbox.value));
}

// Limpa as mensagens de validação
function limparErros() {
    erroNome.textContent = "";
    erroEspecialidade.textContent = "";
    erroServicos.textContent = "";
    erroFormulario.textContent = "";
    erroFormulario.hidden = true;
}

// Valida os campos do formulário
function validarFormulario() {
    limparErros();

    let valido = true;

    if (campoNome.value.trim().length < 2) {
        erroNome.textContent = "Informe um nome com pelo menos 2 caracteres.";
        valido = false;
    }

    if (campoEspecialidade.value.trim().length < 2) {
        erroEspecialidade.textContent =
            "Informe uma especialidade válida.";
        valido = false;
    }

    if (obterServicosSelecionados().length === 0) {
        erroServicos.textContent =
            "Selecione pelo menos um serviço.";
        valido = false;
    }

    return valido;
}

// Salva ou atualiza o profissional
async function salvarProfissional(evento) {
    evento.preventDefault();

    if (salvando || !validarFormulario()) {
        return;
    }

    const dados = {
        nome: campoNome.value.trim(),
        especialidade: campoEspecialidade.value.trim(),
        ativo: campoAtivo.checked,
        servico_ids: obterServicosSelecionados()
    };

    const editando = profissionalEditando !== null;

    const url = editando
        ? `/profissionais/${profissionalEditando.id}`
        : "/profissionais";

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

        fecharModalProfissional();
        await carregarProfissionais();

        mostrarToast(
            editando
                ? "Profissional atualizado com sucesso!"
                : "Profissional cadastrado com sucesso!"
        );
    } catch (erro) {
        erroFormulario.textContent =
            erro.message || "Não foi possível salvar o profissional.";
        erroFormulario.hidden = false;
    } finally {
        salvando = false;
        botaoSalvar.disabled = false;
        botaoSalvar.textContent = editando
            ? "Salvar alterações"
            : "Salvar profissional";
    }
}

// Fecha o modal de cadastro/edição
function fecharModalProfissional() {
    modalProfissional.close();
    formulario.reset();
    limparErros();
}

// Abre a confirmação de exclusão
function abrirConfirmacaoExclusao(profissional) {
    profissionalExcluindo = profissional;

    erroExcluir.textContent = "";
    erroExcluir.hidden = true;

    textoConfirmarExclusao.textContent =
        `Tem certeza de que deseja excluir ${profissional.nome}?`;

    modalExcluir.showModal();
}

// Exclui o profissional após confirmação
async function excluirProfissional() {
    if (!profissionalExcluindo || excluindo) {
        return;
    }

    excluindo = true;
    botaoConfirmarExclusao.disabled = true;
    botaoConfirmarExclusao.textContent = "Excluindo...";

    erroExcluir.hidden = true;

    try {
        await apiFetch(`/profissionais/${profissionalExcluindo.id}`, {
            method: "DELETE"
        });

        modalExcluir.close();
        profissionalExcluindo = null;

        await carregarProfissionais();

        mostrarToast("Profissional excluído com sucesso!");
    } catch (erro) {
        erroExcluir.textContent =
            erro.message || "Não foi possível excluir o profissional.";

        erroExcluir.hidden = false;
    } finally {
        excluindo = false;
        botaoConfirmarExclusao.disabled = false;
        botaoConfirmarExclusao.textContent = "Excluir";
    }
}

// Mostra mensagens gerais
function mostrarErroGeral(mensagem) {
    mensagemGeral.textContent = mensagem;
    mensagemGeral.hidden = false;
}

// Eventos
botaoNovo.addEventListener("click", abrirCadastro);
botaoFechar.addEventListener("click", fecharModalProfissional);
botaoCancelar.addEventListener("click", fecharModalProfissional);

formulario.addEventListener("submit", salvarProfissional);

campoBusca.addEventListener("input", renderizarProfissionais);

botaoCancelarExclusao.addEventListener("click", () => {
    modalExcluir.close();
    profissionalExcluindo = null;
});

botaoConfirmarExclusao.addEventListener("click", excluirProfissional);

// Fecha os modais ao clicar fora
modalProfissional.addEventListener("click", (evento) => {
    if (evento.target === modalProfissional) {
        fecharModalProfissional();
    }
});

modalExcluir.addEventListener("click", (evento) => {
    if (evento.target === modalExcluir) {
        modalExcluir.close();
        profissionalExcluindo = null;
    }
});

// Sair da conta
botaoSair.addEventListener("click", () => {
    localStorage.removeItem("agendapro_token");
    window.location.href = "index.html";
});

// Inicialização
iniciarPagina();
