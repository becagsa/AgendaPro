CORTE = {"nome": "Corte", "duracao_min": 30, "preco": 40.0}


def _criar(client, headers, **extra):
    return client.post("/servicos", json={**CORTE, **extra}, headers=headers)


def test_listar_exige_login(client):
    assert client.get("/servicos").status_code == 401


def test_cliente_pode_listar(client, headers_admin, headers_cliente):
    _criar(client, headers_admin)
    r = client.get("/servicos", headers=headers_cliente)
    assert r.status_code == 200
    assert len(r.json()) == 1


def test_cliente_nao_pode_criar(client, headers_cliente):
    assert _criar(client, headers_cliente).status_code == 403


def test_admin_cria_servico(client, headers_admin):
    r = _criar(client, headers_admin)
    assert r.status_code == 201
    assert r.json()["nome"] == "Corte"
    assert "id" in r.json()


def test_nome_repetido_retorna_409(client, headers_admin):
    _criar(client, headers_admin)
    assert _criar(client, headers_admin).status_code == 409


def test_duracao_zero_retorna_422(client, headers_admin):
    assert _criar(client, headers_admin, duracao_min=0).status_code == 422


def test_preco_negativo_retorna_422(client, headers_admin):
    assert _criar(client, headers_admin, preco=-1).status_code == 422


def test_obter_inexistente_retorna_404(client, headers_admin):
    assert client.get("/servicos/999", headers=headers_admin).status_code == 404


def test_atualizar_servico(client, headers_admin):
    servico_id = _criar(client, headers_admin).json()["id"]
    r = client.put(f"/servicos/{servico_id}", headers=headers_admin,
                   json={"nome": "Corte", "duracao_min": 30, "preco": 45.0})
    assert r.status_code == 200
    assert r.json()["preco"] == 45.0


def test_atualizar_para_nome_de_outro_retorna_409(client, headers_admin):
    _criar(client, headers_admin)
    outro = _criar(client, headers_admin, nome="Barba").json()["id"]
    r = client.put(f"/servicos/{outro}", headers=headers_admin, json=CORTE)
    assert r.status_code == 409


def test_excluir_servico(client, headers_admin):
    servico_id = _criar(client, headers_admin).json()["id"]
    assert client.delete(f"/servicos/{servico_id}", headers=headers_admin).status_code == 204
    assert client.get(f"/servicos/{servico_id}", headers=headers_admin).status_code == 404


def test_excluir_inexistente_retorna_404(client, headers_admin):
    assert client.delete("/servicos/999", headers=headers_admin).status_code == 404