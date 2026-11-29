-- DML -----------------------
-- dados
PRAGMA foreign_keys = ON;


-- INSERT
INSERT INTO usuarios (nome, email, senha_hash, telefone, perfil)
VALUES ('Rebeca Santos', 'beca@email.com', 'beca123', '14999990000', 'cliente');

INSERT INTO usuarios (nome, email, senha_hash, perfil)
VALUES ('Administrador', 'admin@email.com', 'admin123', 'admin');

INSERT INTO profissionais (nome, especialidade) VALUES ('Estér Gonçalves', 'Cabelereira');
INSERT INTO profissionais (nome, especialidade) VALUES ('Richard Andrejevas', 'Barbeiro');

--cria uma linha nova
INSERT INTO servicos (nome, duracao_min, preco) VALUES ('Corte', 30, 40.00);
INSERT INTO servicos (nome, duracao_min, preco) VALUES ('Barba', 20, 25.00);

INSERT INTO profissional_servico (profissional_id, servico_id) VALUES (1, 1);
INSERT INTO profissional_servico (profissional_id, servico_id) VALUES (1, 2);
INSERT INTO profissional_servico (profissional_id, servico_id) VALUES (2, 1);

INSERT INTO agendamentos (usuario_id, profissional_id, servico_id, data_hora_inicio, data_hora_fim)
VALUES (1, 1, 1, '2026-12-10 14:00', '2026-12-10 14:30');

INSERT INTO agendamentos (usuario_id, profissional_id, servico_id, data_hora_inicio, data_hora_fim)
VALUES (1, 2, 1, '2026-12-11 10:00', '2026-12-11 10:30');

SELECT * FROM agendamentos;

-- UPDATE
-- remarcar um agendamento
UPDATE agendamentos
   SET data_hora_inicio = '2026-12-10 15:00',
       data_hora_fim    = '2026-12-10 15:30'
 WHERE id = 1;
 -- where obrigatório

-- atualizar preço de um serviço
UPDATE servicos SET preco = 45.00 WHERE nome = 'Corte';

SELECT * FROM agendamentos WHERE id = 1;

-- DELETE
-- remover um agendamento
DELETE FROM agendamentos WHERE id = 2;

-- remover vínculo profissional-serviço
DELETE FROM profissional_servico WHERE profissional_id = 2 AND servico_id = 1;

SELECT * FROM agendamentos;
