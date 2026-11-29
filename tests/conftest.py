import os

# Define variáveis antes de importar o app (config exige SECRET_KEY)
os.environ.setdefault("SECRET_KEY", "chave-apenas-para-testes-com-mais-de-32-caracteres")
os.environ["DATABASE_URL"] = "sqlite://"

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event, select
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database import Base, get_db
from app.main import app
from app.models import Usuario


@pytest.fixture()
def client():
    """Banco em memória, novo a cada teste: testes isolados e rápidos."""
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False},
                           poolclass=StaticPool)

    @event.listens_for(engine, "connect")
    def _fk(dbapi_conn, _):
        dbapi_conn.execute("PRAGMA foreign_keys = ON")

    Base.metadata.create_all(engine)
    Session = sessionmaker(bind=engine, autoflush=False, autocommit=False)

    def _get_db():
        db = Session()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = _get_db
    with TestClient(app) as c:
        c.session_factory = Session      # permite aos testes mexerem direto no banco
        yield c
    app.dependency_overrides.clear()


def _criar_usuario_e_logar(client, email, perfil):
    """Cadastra pela API, ajusta o perfil no banco e devolve o cabeçalho de login."""
    client.post("/auth/register", json={
        "nome": "Usuario Teste", "email": email, "senha": "senha12345"})

    if perfil == "admin":
        db = client.session_factory()
        usuario = db.scalar(select(Usuario).where(Usuario.email == email))
        usuario.perfil = "admin"
        db.commit()
        db.close()

    r = client.post("/auth/login", data={"username": email, "password": "senha12345"})
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


@pytest.fixture()
def criar_login(client):
    """Devolve uma função: criar_login("a@b.com", "admin") -> cabeçalho Authorization."""
    def _criar(email, perfil="cliente"):
        return _criar_usuario_e_logar(client, email, perfil)
    return _criar


@pytest.fixture()
def headers_admin(client):
    return _criar_usuario_e_logar(client, "admin@teste.com", "admin")


@pytest.fixture()
def headers_cliente(client):
    return _criar_usuario_e_logar(client, "cliente@teste.com", "cliente")
