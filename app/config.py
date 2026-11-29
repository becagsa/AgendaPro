"""Configurações lidas de variáveis de ambiente (.env). Nenhum segredo fica no código."""
import os

from dotenv import load_dotenv

load_dotenv()

DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./agendapro.db")
SECRET_KEY = os.getenv("SECRET_KEY")
ACCESS_TOKEN_EXPIRE_MINUTES = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "60"))
ALGORITHM = "HS256"

# Valor de exemplo do .env.example: se alguém esquecer de trocar, o app não sobe.
SECRET_KEY_EXEMPLO = "troque-por-uma-chave-longa-e-aleatoria"

if not SECRET_KEY or SECRET_KEY == SECRET_KEY_EXEMPLO or len(SECRET_KEY) < 32:
    raise RuntimeError(
        "SECRET_KEY inválida. Copie .env.example para .env e gere uma chave com: "
        "python -c \"import secrets; print(secrets.token_hex(32))\""
    )
