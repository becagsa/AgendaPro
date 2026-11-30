"""Cria um administrador (ou promove um usuário que já existe).

O cadastro pelo site SEMPRE cria clientes (regra de segurança: ninguém vira admin
pela internet). Por isso o primeiro administrador é criado por este script.

Uso, na raiz do projeto, com o venv ativo:
    python -m scripts.criar_admin
"""
import getpass
import sys

from pydantic import ValidationError
from sqlalchemy import select

from app.database import Base, SessionLocal, engine
from app.models import Usuario
from app.schemas import UsuarioCreate
from app.security import gerar_hash


def main() -> int:
    Base.metadata.create_all(bind=engine)      # garante que as tabelas existem

    print("=== Criar administrador do AgendaPro ===")
    nome = input("Nome: ").strip()
    email = input("E-mail: ").strip()
    senha = getpass.getpass("Senha (8 a 72 caracteres; não aparece enquanto digita): ")

    # Reaproveita as mesmas validações da API (e-mail válido, tamanho da senha...)
    try:
        dados = UsuarioCreate(nome=nome, email=email, senha=senha)
    except ValidationError as erro:
        print("\nDados inválidos:")
        for item in erro.errors():
            print(f" - {item['loc'][-1]}: {item['msg']}")
        return 1

    with SessionLocal() as db:
        existente = db.scalar(select(Usuario).where(Usuario.email == dados.email))

        if existente:
            existente.perfil = "admin"
            db.commit()
            print(f"\n{existente.email} já existia e agora é administrador (senha mantida).")
            return 0

        db.add(Usuario(
            nome=dados.nome,
            email=dados.email,
            senha_hash=gerar_hash(dados.senha),   # a senha nunca é gravada em texto puro
            perfil="admin",
        ))
        db.commit()
        print(f"\nAdministrador {dados.email} criado com sucesso.")
        return 0


if __name__ == "__main__":
    sys.exit(main())
