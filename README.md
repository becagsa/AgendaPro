# AgendaPro

Sistema de agendamento para salões, barbearias e clínicas.
Projeto das disciplinas Aplicações Digitais e Prática em Banco de Dados.

## Como executar
```
python -m venv .venv
.venv\Scripts\activate          # Windows  (Linux/Mac: source .venv/bin/activate)
pip install -r requirements.txt
copy .env.example .env          # Linux/Mac: cp .env.example .env
```
Edite o `.env` e defina `SECRET_KEY` (gere com
`python -c "import secrets; print(secrets.token_hex(32))"`).

```
pytest                          # roda os testes
uvicorn app.main:app --reload   # sobe a API
```
Documentação interativa (Swagger): http://127.0.0.1:8000/docs

## Documentação
Veja a pasta `docs/`.
