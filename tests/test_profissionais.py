SERVICO = {"nome": "Corte", "duracao_min": 30, "preco": 40.0}


def _criar_servico(client, headers, **extra):
    return client.post("/servicos", json={**SERVICO, **extra}, headers=headers).json()["id"]


def _dados(servico_ids, **extra):
    return {"nome": "Carlos Souza", "especialidade": "Barbeiro", "ativo": True,
            "servico_ids": servico_ids, **extra}


def _criar(client, headers, servico_ids, **extra):
    return client.post("/profissionais", json=_dados(servico_ids, **extra), headers=headers)


def test_listar_exige_login(client):
    assert client.get("/profissionais").status_code == 401


def test_cliente_pode_listar(client, headers_admin, headers_cliente):
    servico_id = _criar_servico(client, headers_admin)
    _criar(client, headers_admin, [servico_id])
    r = client.get("/profissionais", headers=headers_cliente)
    assert r.status_code == 200
    assert len(r.json()) == 1


def test_cliente_nao_pode_criar(client, headers_admin, headers_cliente):
    servico_id = _criar_servico(client, headers_admin)
    assert _criar(client, headers_cliente, [servico_id]).status_code == 403


def test_admin_cria_profissional_com_servicos(client, headers_admin):
    servico_id = _criar_servico(client, headers_admin)
    r = _criar(client, headers_admin, [servico_id])
    assert r.status_code == 201
    corpo = r.json()
    assert corpo["ativo"] is True                       # o front exige true/false
    assert [s["id"] for s in corpo["servicos"]] == [servico_id]


def test_criar_sem_servicos(client, headers_admin):
    r = _criar(client, headers_admin, [])
    assert r.status_code == 201
    assert r.json()["servicos"] == []


def test_servico_inexistente_retorna_404(client, headers_admin):
    assert _criar(client, headers_admin, [999]).status_code == 404


def test_nome_curto_retorna_422(client, headers_admin):
    assert _criar(client, headers_admin, [], nome="A").status_code == 422


def test_obter_inexistente_retorna_404(client, headers_admin):
    assert client.get("/profissionais/999", headers=headers_admin).status_code == 404


def test_atualizar_troca_servicos_e_desativa(client, headers_admin):
    corte = _criar_servico(client, headers_admin)
    barba = _criar_servico(client, headers_admin, nome="Barba")
    profissional_id = _criar(client, headers_admin, [corte]).json()["id"]

    r = client.put(f"/profissionais/{profissional_id}", headers=headers_admin,
                   json=_dados([barba], ativo=False))

    assert r.status_code == 200
    assert r.json()["ativo"] is False
    assert [s["id"] for s in r.json()["servicos"]] == [barba]


def test_excluir_profissional(client, headers_admin):
    profissional_id = _criar(client, headers_admin, []).json()["id"]
    assert client.delete(f"/profissionais/{profissional_id}",
                         headers=headers_admin).status_code == 204
    assert client.get(f"/profissionais/{profissional_id}",
                      headers=headers_admin).status_code == 404


def test_excluir_inexistente_retorna_404(client, headers_admin):
    assert client.delete("/profissionais/999", headers=headers_admin).status_code == 404
