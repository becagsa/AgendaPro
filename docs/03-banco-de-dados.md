# AgendaPro - Banco de Dados

## Modelo conceitual (diagrama entidade-relacionamento)

```mermaid
erDiagram
    USUARIOS ||--o{ AGENDAMENTOS : "realiza"
    PROFISSIONAIS ||--o{ AGENDAMENTOS : "atende"
    SERVICOS ||--o{ AGENDAMENTOS : "é contratado em"
    PROFISSIONAIS ||--o{ PROFISSIONAL_SERVICO : "executa"
    SERVICOS ||--o{ PROFISSIONAL_SERVICO : "é executado por"

    USUARIOS {
        int id PK
        text nome
        text email UK
        text senha_hash
        text telefone
        text perfil "cliente | admin"
        text criado_em
    }
    PROFISSIONAIS {
        int id PK
        text nome
        text especialidade
        int ativo
    }
    SERVICOS {
        int id PK
        text nome UK
        int duracao_min
        real preco
    }
    PROFISSIONAL_SERVICO {
        int profissional_id PK,FK
        int servico_id PK,FK
    }
    AGENDAMENTOS {
        int id PK
        int usuario_id FK
        int profissional_id FK
        int servico_id FK
        text data_hora_inicio
        text data_hora_fim
        text status "agendado | concluido | cancelado"
        text observacao
        text criado_em
    }
```

## Relacionamentos

| Relação | Tipo | Explicação |
|---|---|---|
| usuarios → agendamentos | 1:N | Um cliente faz vários agendamentos |
| profissionais → agendamentos | 1:N | Um profissional atende vários agendamentos |
| servicos → agendamentos | 1:N | Um serviço aparece em vários agendamentos |
| profissionais ↔ servicos | N:N | Resolvida pela tabela `profissional_servico` |

## Restrições de integridade

- **PK** em todas as tabelas (composta em `profissional_servico`).
- **UNIQUE**: `usuarios.email`, `servicos.nome`.
- **CHECK**: perfil e status com valores fixos; `duracao_min > 0`; `preco >= 0`; `data_hora_fim > data_hora_inicio`.
- **FK com RESTRICT** em `agendamentos`: impede apagar usuário, profissional ou serviço que já tenha agendamento (preserva o histórico).
- **FK com CASCADE** em `profissional_servico`: ao apagar um profissional ou serviço, os vínculos somem junto.

## Regras de negócio (implementadas na API, não no banco)

- Não pode haver dois agendamentos `agendado` do mesmo profissional em horários que se sobrepõem.
- O profissional precisa ter o serviço em `profissional_servico`.
- Agendamento só no futuro e em horário de funcionamento.
- Cancelamento só com antecedência mínima (ex.: 2 horas).
- Cliente só vê e altera os próprios agendamentos; admin gerencia tudo.

## Scripts

- Criação: [`sql/01_criar_banco.sql`](../sql/01_criar_banco.sql)
- DML de exemplo: [`sql/02_dml_exemplos.sql`](../sql/02_dml_exemplos.sql)
