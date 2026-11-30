# 5. Integrações externas e testes

## 5.1 Integrações externas

O AgendaPro **não utiliza APIs ou serviços externos**. O enunciado trata essas integrações
como opcionais ("poderá consumir") e, para manter o escopo simples e coerente com os
requisitos, optou-se por concentrar o esforço na API própria, no banco de dados, na
autenticação e nos testes.

Como evolução futura, foi identificada a **BrasilAPI** (feriados nacionais) com a finalidade
de bloquear agendamentos em feriados. Seriam necessários: consulta com tempo limite
(*timeout*), cache por ano e comportamento definido para falha do serviço externo
(não bloquear o agendamento). Essa integração não faz parte da versão entregue.

## 5.2 Testes automatizados

### Ferramentas
- **pytest 8.3.4**: executa e relata os testes.
- **TestClient (Starlette/httpx)**: chama a API sem precisar subir o servidor.
- **Banco SQLite em memória**: cada teste recebe um banco novo e vazio, o que torna os
  testes independentes entre si e não altera o banco real.

### Como executar
```
python -m pytest -v
```

### Resultado
`84 passed` em ~112 s (Python 3.13.12, pytest 8.3.4). A duração se deve principalmente
ao custo proposital do bcrypt na criação de usuários de teste.

### Organização

| Arquivo | Qtde | Tipo | O que valida |
|---|---|---|---|
| `tests/test_regras_agendamento.py` | 21 | **Unitário** (sem banco, sem HTTP) | Sobreposição de horários, expediente, antecedência de cancelamento, grade de horários livres |
| `tests/test_auth.py` | 9 | API | Cadastro, e-mail duplicado, validação de senha e e-mail, login, rota protegida |
| `tests/test_servico.py` | 12 | API | CRUD de serviços, permissões (cliente x admin), validações, duplicidade |
| `tests/test_profissionais.py` | 11 | API | CRUD de profissionais, vínculo N:N com serviços, permissões |
| `tests/test_agendamento.py` | 31 | API | Criação, conflitos, expediente, remarcação, cancelamento, status, exclusão, acesso por perfil, integridade |
| `tests/conftest.py` | – | Suporte | Banco em memória, login de usuários de teste (fixtures) |

**Distinção usada:** os 21 testes de `test_regras_agendamento.py` são **testes unitários**
(funções puras de data). Os demais exercitam a API completa (rota, validação, regra, banco)
e são **testes de API/integração**.

### Cenários cobertos (relação com as regras de negócio)

| Regra | Exemplos de teste |
|---|---|
| RN01 profissional/serviço existem e ativo | `test_profissional_inexistente_retorna_404`, `test_profissional_inativo_retorna_422` |
| RN02 profissional realiza o serviço | `test_profissional_que_nao_realiza_o_servico_retorna_422` |
| RN03 horário no futuro | `test_horario_no_passado_retorna_422` |
| RN04 expediente (seg–sáb, 09h–18h) | `test_fora_do_expediente_retorna_422`, `test_domingo_retorna_422`, `test_termina_exatamente_no_fechamento_e_valido` |
| RN05 sem sobreposição | `test_conflito_de_horario_retorna_409`, `test_conflito_parcial_retorna_409`, `test_horarios_colados_sao_permitidos` |
| RN06 cancelamento com 2 h | `test_cliente_nao_cancela_com_menos_de_2_horas`, `test_admin_cancela_mesmo_com_menos_de_2_horas` |
| RN07 acesso por perfil | `test_cliente_ve_apenas_os_proprios`, `test_cliente_nao_acessa_agendamento_de_outro` |
| RN08 status permite remarcar/cancelar | `test_cancelar_duas_vezes_retorna_409` |
| RN10 e-mail único / cadastro cria cliente | `test_cadastro_email_duplicado`, `test_nao_vira_admin_pelo_cadastro` |
| RN11 validações de serviço | `test_duracao_zero_retorna_422`, `test_preco_negativo_retorna_422`, `test_nome_repetido_retorna_409` |
| RN12 não excluir o que tem histórico | `test_nao_exclui_profissional_com_agendamentos`, `test_nao_exclui_servico_com_agendamentos` |
| RN13 reativar sem conflito | `test_reativar_com_horario_ocupado_retorna_409` |
| RN14 somente admin gerencia | `test_cliente_nao_pode_criar`, `test_cliente_nao_altera_status`, `test_cliente_nao_exclui_agendamento` |
| Autenticação (RNF) | `test_rota_protegida_sem_token`, `test_login_senha_errada`, `test_cadastro_sucesso_nao_expoe_senha` |

### Técnicas utilizadas
- **Fixtures** (`client`, `headers_admin`, `headers_cliente`, `criar_login`) para preparar o cenário.
- **Substituição de dependência** (`dependency_overrides`) para trocar o banco real pelo de teste.
- **Datas dinâmicas** (próxima segunda-feira) nos testes de API, para que não "envelheçam".
- **Hora injetável** nos testes unitários, para resultados sempre iguais.

### Problemas identificados durante os testes
(Preencha com o que realmente ocorreu. Exemplos reais do projeto: `ModuleNotFoundError`
por ambiente virtual sem as dependências; `NameError` por trecho de configuração aplicado
de forma incompleta.)

### Limitações
- A interface (front-end) foi validada **manualmente**, sem testes automatizados.
- Não há teste de carga nem de concorrência (dois pedidos simultâneos para o mesmo horário).
