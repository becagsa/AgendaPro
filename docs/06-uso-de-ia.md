# 6. Uso de Inteligência Artificial

> RASCUNHO: confira cada item, ajuste com suas palavras e acrescente o que mais ocorreu.
> Só mantenha o que de fato aconteceu com você.

## Ferramentas e modelos
- **Claude (Anthropic)**, via aplicativo/web de chat. Modelo: (confira no seletor do app, ex.: Claude Sonnet 5.5).
- (Se usou outra IA para gerar as telas do front-end, liste aqui: ferramenta e modelo.)

## Atividades em que a IA foi usada
- Sugestão e comparação de ideias de projeto; escolha do tema.
- Apoio na modelagem do banco de dados e na escrita dos scripts SQL (criação e DML).
- Estrutura inicial da API (configuração, modelos, autenticação JWT/bcrypt) e testes.
- Orientação para escrever as rotas e as regras de negócio de agendamento.
- Geração do front-end (telas em HTML/CSS/JavaScript) a partir de um prompt de design.
- Revisão de documentos e explicação do código para estudo.

## Principais dificuldades encontradas
- Configurar o ambiente: ambiente virtual (venv), instalação de dependências, `.env`.
- Entender a ligação entre rotas, schemas, models e regras de negócio.
- Fazer o front-end se comunicar com a API (mesma origem, token, formato do login).
- (Acrescente as suas.)

## Erros e limitações identificados nas respostas da IA
| Situação | O que ocorreu |
|---|---|
| IA não executa o código do projeto | O código foi gerado sem poder rodá-lo; erros só apareceram quando executei no meu computador |
| Script de DML inicial | Não trazia `SELECT` antes e depois para comprovar UPDATE e DELETE; foi preciso complementar |
| Diferença de tipos de data | O script SQL usa `TEXT` e o ORM usa `DateTime`; a API passou a criar seu próprio banco |
| Front-end gerado | Referenciava `api.js` e `acesso.js`, que não haviam sido gerados; precisaram ser criados |
| Nomes de arquivos | O download renomeou `.env.example` para `_.env.example` |
| (acrescente) | |

## Erros que tive ao executar e como corrigi
| Erro | Causa | Correção |
|---|---|---|
| `ModuleNotFoundError: No module named 'sqlalchemy'` | Dependências não instaladas / venv não ativo | `pip install -r requirements.txt` com o `(.venv)` ativo |
| `NameError: SECRET_KEY_EXEMPLO` | Apliquei só parte do trecho do `config.py` | Defini a constante antes do `if` |
| venv quebrado após mover o projeto | O venv guarda caminhos absolutos | Recriei o venv na nova pasta |
| Pasta `docs/AgendaPro` duplicada | Extração do zip dentro da pasta errada | Removi a pasta e tirei do Git (`git rm --cached`) |
| `servicos.py` inicial não funcionava | Copiei o `auth.py` sem adaptar (imports, prefixo, constante `HTTP_404_CONFLICT` inexistente, `Field` mal usado) | Reescrevi seguindo o padrão correto, entendendo cada rota |
| (acrescente os seus, ex.: erro ao abrir o site) | | |

## Correções e adaptações feitas por mim
- Revisei e adaptei os modelos, regras e telas ao escopo do projeto.
- Executei e validei os testes (84 passando) no meu ambiente.
- Reorganizei a estrutura de pastas, o `.gitignore` e o controle de versão.

## Avaliação da contribuição da IA
(Escreva com suas palavras, 4 a 6 linhas. Ideias: acelerou a estrutura e a explicação de
conceitos; exigiu conferência constante porque errou/omitiu detalhes e não executa o código;
a compreensão final só veio ao rodar, ler e modificar o código por conta própria.)

## Responsabilidade
Todo o conteúdo entregue foi revisado por mim, e sou capaz de explicar o código desenvolvido.
