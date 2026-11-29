# 9 testes
DADOS = {"nome": "Maria Silva", "email": "maria@email.com",
         "senha": "senha12345", "telefone": "14999990000"}


def _cadastrar(client, **extra):
    return client.post("/auth/register", json={**DADOS, **extra})


def _login(client, email="maria@email.com", senha="senha12345"):
    return client.post("/auth/login", data={"username": email, "password": senha})


def test_cadastro_sucesso_nao_expoe_senha(client):
    r = _cadastrar(client)
    assert r.status_code == 201
    corpo = r.json()
    assert corpo["perfil"] == "cliente"
    assert "senha" not in corpo and "senha_hash" not in corpo


def test_cadastro_email_duplicado(client):
    _cadastrar(client)
    assert _cadastrar(client).status_code == 409


def test_cadastro_senha_curta_rejeitada(client):
    assert _cadastrar(client, senha="123").status_code == 422


def test_cadastro_email_invalido_rejeitado(client):
    assert _cadastrar(client, email="nao-e-email").status_code == 422


def test_nao_vira_admin_pelo_cadastro(client):
    r = _cadastrar(client, perfil="admin")
    assert r.status_code == 201
    assert r.json()["perfil"] == "cliente"


def test_login_sucesso_retorna_token(client):
    _cadastrar(client)
    r = _login(client)
    assert r.status_code == 200
    assert r.json()["token_type"] == "bearer"


def test_login_senha_errada(client):
    _cadastrar(client)
    assert _login(client, senha="errada123").status_code == 401


def test_rota_protegida_sem_token(client):
    assert client.get("/auth/me").status_code == 401


def test_rota_protegida_com_token(client):
    _cadastrar(client)
    token = _login(client).json()["access_token"]
    r = client.get("/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert r.status_code == 200
    assert r.json()["email"] == "maria@email.com"
