-- BANCO DE DADOS- AgendaPro
-- estrutura
PRAGMA foreign_keys = ON;  

DROP TABLE IF EXISTS agendamentos;
DROP TABLE IF EXISTS profissional_servico;
DROP TABLE IF EXISTS servicos;
DROP TABLE IF EXISTS profissionais;
DROP TABLE IF EXISTS usuarios;

-- tabela de clientes ou adms 
CREATE TABLE usuarios (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    nome        TEXT    NOT NULL,
    email       TEXT    NOT NULL UNIQUE,
    senha_hash  TEXT    NOT NULL,                       -- nunca senha em texto puro
    telefone    TEXT,
    perfil      TEXT    NOT NULL DEFAULT 'cliente'
                CHECK (perfil IN ('cliente', 'admin')),
    criado_em   TEXT    NOT NULL DEFAULT (datetime('now'))
);

-- tabela dos proprietários
CREATE TABLE profissionais (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    nome          TEXT    NOT NULL,
    especialidade TEXT,
    ativo         INTEGER NOT NULL DEFAULT 1 CHECK (ativo IN (0, 1))
);

-- serviços: oq é oferecido
CREATE TABLE servicos (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    nome        TEXT    NOT NULL UNIQUE,
    duracao_min INTEGER NOT NULL CHECK (duracao_min > 0),
    preco       REAL    NOT NULL CHECK 
    (preco >= 0) --os check impedem duração zero e preço negativo -- 
);

-- N:N , um profissional faz varios serviços e um serviço é feito por vários profissionais. chave primatia composta, impede duplicidade
CREATE TABLE profissional_servico (
    profissional_id INTEGER NOT NULL,
    servico_id      INTEGER NOT NULL,
    PRIMARY KEY (profissional_id, servico_id),
    FOREIGN KEY (profissional_id) REFERENCES profissionais(id) ON DELETE CASCADE,
    FOREIGN KEY (servico_id)      REFERENCES servicos(id)      ON DELETE CASCADE
    -- se você apaga o profissional as relações dele tambem somem
);

-- tabela central 
CREATE TABLE agendamentos (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    usuario_id      INTEGER NOT NULL,
    profissional_id INTEGER NOT NULL,
    servico_id      INTEGER NOT NULL,
    data_hora_inicio TEXT   NOT NULL,                   -- formato 'YYYY-MM-DD HH:MM'
    data_hora_fim    TEXT   NOT NULL,
    status          TEXT    NOT NULL DEFAULT 'agendado'
                    CHECK (status IN ('agendado', 'concluido', 'cancelado')),
    observacao      TEXT,
    criado_em       TEXT    NOT NULL DEFAULT (datetime('now')),
    CHECK (data_hora_fim > data_hora_inicio),
    -- impede q o agendamento termine antes de começar
    FOREIGN KEY (usuario_id)      REFERENCES usuarios(id)       ON DELETE RESTRICT,
    --impede que agende com usuário que não existe
    FOREIGN KEY (profissional_id) REFERENCES profissionais(id)  ON DELETE RESTRICT,
    FOREIGN KEY (servico_id)      REFERENCES servicos(id)       ON DELETE RESTRICT
    -- preserva o agenddamento
);

-- índice
CREATE INDEX idx_agend_prof_inicio ON agendamentos (profissional_id, data_hora_inicio);
