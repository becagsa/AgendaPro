# 4. Endpoints e autenticação

## Autenticação
(Explique: cadastro, hash com bcrypt, login devolve JWT, token enviado no cabeçalho
`Authorization: Bearer ...`, expiração, perfis cliente/admin.)

## Endpoints
| Método | Rota | Acesso | Descrição |
|---|---|---|---|
| POST | /auth/register | público | Cadastra cliente |
| POST | /auth/login | público | Retorna token JWT |
| GET | /auth/me | logado | Dados do usuário logado |

(Adicione as demais rotas conforme forem criadas.)
