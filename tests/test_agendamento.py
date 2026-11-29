from datetime import date, datetime, time, timedelta

from sqlalchemy import select

from app.models import Agendamento, Usuario


# ---------- auxiliares ----------

def _proxima_segunda():
    """Uma segunda-feira sempre no futuro (dia útil dentro do expediente)."""
    hoje = date.today()
    dias = (7 - hoje.weekday()) % 7 or 7
    return hoje + timedelta(days=dias)


def _iso(dia, hora, minuto=0):
    return datetime.combine(dia, time(hora, minuto)).isoformat(timespec="seconds")


def _cenario(client, headers_admin):
    """Cria um serviço de 30 min e um profissional que o realiza."""
    servico_id = client.post("/servicos", headers=headers_admin, json={
        "nome": "Corte", "duracao_min": 30, "preco": 40}).json()["id"]
    profissional_id = client.post("/profissionais", headers=headers_admin, json={
        "nome": "Carlos Souza", "especialidade": "Barbeiro", "ativo": True,
        "servico_ids": [servico_id]}).json()["id"]
    return servico_id, profissional_id


def _agendar(client, headers, profissional_id, servico_id, inicio_iso, **extra):
    return client.post("/agendamentos", headers=headers, json={
        "profissional_id": profissional_id, "servico_id": servico_id,
        "data_hora_inicio": inicio_iso, **extra})


def _inserir_direto(client, email, profissional_id, servico_id, inicio):
    """Insere no banco sem passar pelas regras (para simular situações no tempo)."""
    db = client.session_factory()
    usuario = db.scalar(select(Usuario).where(Usuario.email == email))
    agendamento = Agendamento(
        usuario_id=usuario.id, profissional_id=profissional_id, servico_id=servico_id,
        data_hora_inicio=inicio, data_hora_fim=inicio + timedelta(minutes=30))
    db.add(agendamento)
    db.commit()
    agendamento_id = agendamento.id
    db.close()
    return agendamento_id


# ---------- criar ----------

def test_criar_exige_login(client):
    r = client.post("/agendamentos", json={})
    assert r.status_code == 401


def test_cliente_cria_agendamento(client, headers_admin, headers_cliente):
    servico, prof = _cenario(client, headers_admin)
    segunda = _proxima_segunda()

    r = _agendar(client, headers_cliente, prof, servico, _iso(segunda, 10), observacao="Corte social")

    assert r.status_code == 201
    corpo = r.json()
    assert corpo["status"] == "agendado"
    assert corpo["data_hora_fim"] == _iso(segunda, 10, 30)    # fim calculado pela API
    assert corpo["servico"]["nome"] == "Corte"
    assert corpo["profissional"]["nome"] == "Carlos Souza"
    assert corpo["observacao"] == "Corte social"


def test_conflito_de_horario_retorna_409(client, headers_admin, headers_cliente):
    servico, prof = _cenario(client, headers_admin)
    segunda = _proxima_segunda()
    _agendar(client, headers_cliente, prof, servico, _iso(segunda, 10))

    r = _agendar(client, headers_cliente, prof, servico, _iso(segunda, 10))
    assert r.status_code == 409


def test_conflito_parcial_retorna_409(client, headers_admin, headers_cliente):
    servico, prof = _cenario(client, headers_admin)
    segunda = _proxima_segunda()
    _agendar(client, headers_cliente, prof, servico, _iso(segunda, 10))

    r = _agendar(client, headers_cliente, prof, servico, _iso(segunda, 10, 15))
    assert r.status_code == 409


def test_horarios_colados_sao_permitidos(client, headers_admin, headers_cliente):
    servico, prof = _cenario(client, headers_admin)
    segunda = _proxima_segunda()
    _agendar(client, headers_cliente, prof, servico, _iso(segunda, 10))

    r = _agendar(client, headers_cliente, prof, servico, _iso(segunda, 10, 30))
    assert r.status_code == 201


def test_horario_no_passado_retorna_422(client, headers_admin, headers_cliente):
    servico, prof = _cenario(client, headers_admin)
    ontem = date.today() - timedelta(days=1)
    r = _agendar(client, headers_cliente, prof, servico, _iso(ontem, 10))
    assert r.status_code == 422


def test_fora_do_expediente_retorna_422(client, headers_admin, headers_cliente):
    servico, prof = _cenario(client, headers_admin)
    r = _agendar(client, headers_cliente, prof, servico, _iso(_proxima_segunda(), 7))
    assert r.status_code == 422


def test_domingo_retorna_422(client, headers_admin, headers_cliente):
    servico, prof = _cenario(client, headers_admin)
    domingo = _proxima_segunda() + timedelta(days=6)
    r = _agendar(client, headers_cliente, prof, servico, _iso(domingo, 10))
    assert r.status_code == 422


def test_profissional_que_nao_realiza_o_servico_retorna_422(client, headers_admin, headers_cliente):
    _, prof = _cenario(client, headers_admin)
    barba = client.post("/servicos", headers=headers_admin, json={
        "nome": "Barba", "duracao_min": 20, "preco": 25}).json()["id"]

    r = _agendar(client, headers_cliente, prof, barba, _iso(_proxima_segunda(), 10))
    assert r.status_code == 422


def test_profissional_inativo_retorna_422(client, headers_admin, headers_cliente):
    servico, prof = _cenario(client, headers_admin)
    client.put(f"/profissionais/{prof}", headers=headers_admin, json={
        "nome": "Carlos Souza", "especialidade": "Barbeiro", "ativo": False,
        "servico_ids": [servico]})

    r = _agendar(client, headers_cliente, prof, servico, _iso(_proxima_segunda(), 10))
    assert r.status_code == 422


def test_profissional_inexistente_retorna_404(client, headers_admin, headers_cliente):
    servico, _ = _cenario(client, headers_admin)
    r = _agendar(client, headers_cliente, 999, servico, _iso(_proxima_segunda(), 10))
    assert r.status_code == 404


# ---------- listar e controle de acesso ----------

def test_cliente_ve_apenas_os_proprios(client, headers_admin, criar_login):
    servico, prof = _cenario(client, headers_admin)
    segunda = _proxima_segunda()
    ana = criar_login("ana@teste.com")
    bia = criar_login("bia@teste.com")
    _agendar(client, ana, prof, servico, _iso(segunda, 9))
    _agendar(client, bia, prof, servico, _iso(segunda, 11))

    assert len(client.get("/agendamentos", headers=ana).json()) == 1
    assert len(client.get("/agendamentos", headers=bia).json()) == 1
    assert len(client.get("/agendamentos", headers=headers_admin).json()) == 2


def test_cliente_nao_acessa_agendamento_de_outro(client, headers_admin, criar_login):
    servico, prof = _cenario(client, headers_admin)
    ana = criar_login("ana@teste.com")
    bia = criar_login("bia@teste.com")
    agendamento_id = _agendar(client, ana, prof, servico,
                              _iso(_proxima_segunda(), 9)).json()["id"]

    r = client.post(f"/agendamentos/{agendamento_id}/cancelar", headers=bia)
    assert r.status_code == 404


# ---------- horários livres ----------

def test_horarios_livres_nao_incluem_o_ocupado(client, headers_admin, headers_cliente):
    servico, prof = _cenario(client, headers_admin)
    segunda = _proxima_segunda()
    _agendar(client, headers_cliente, prof, servico, _iso(segunda, 10))

    r = client.get("/agendamentos/horarios-livres", headers=headers_cliente, params={
        "profissional_id": prof, "servico_id": servico, "data": segunda.isoformat()})

    assert r.status_code == 200
    horarios = r.json()
    assert "09:00" in horarios and "10:30" in horarios
    assert "10:00" not in horarios


def test_horarios_livres_domingo_vazio(client, headers_admin, headers_cliente):
    servico, prof = _cenario(client, headers_admin)
    domingo = _proxima_segunda() + timedelta(days=6)
    r = client.get("/agendamentos/horarios-livres", headers=headers_cliente, params={
        "profissional_id": prof, "servico_id": servico, "data": domingo.isoformat()})
    assert r.status_code == 200
    assert r.json() == []


# ---------- remarcar ----------

def test_remarcar_agendamento(client, headers_admin, headers_cliente):
    servico, prof = _cenario(client, headers_admin)
    segunda = _proxima_segunda()
    agendamento_id = _agendar(client, headers_cliente, prof, servico,
                              _iso(segunda, 10)).json()["id"]

    r = client.patch(f"/agendamentos/{agendamento_id}", headers=headers_cliente,
                     json={"data_hora_inicio": _iso(segunda, 15)})

    assert r.status_code == 200
    assert r.json()["data_hora_inicio"] == _iso(segunda, 15)
    assert r.json()["data_hora_fim"] == _iso(segunda, 15, 30)


def test_remarcar_para_horario_ocupado_retorna_409(client, headers_admin, headers_cliente):
    servico, prof = _cenario(client, headers_admin)
    segunda = _proxima_segunda()
    _agendar(client, headers_cliente, prof, servico, _iso(segunda, 10))
    segundo = _agendar(client, headers_cliente, prof, servico, _iso(segunda, 11)).json()["id"]

    r = client.patch(f"/agendamentos/{segundo}", headers=headers_cliente,
                     json={"data_hora_inicio": _iso(segunda, 10)})
    assert r.status_code == 409


def test_remarcar_para_o_proprio_horario_nao_conflita(client, headers_admin, headers_cliente):
    servico, prof = _cenario(client, headers_admin)
    segunda = _proxima_segunda()
    agendamento_id = _agendar(client, headers_cliente, prof, servico,
                              _iso(segunda, 10)).json()["id"]

    r = client.patch(f"/agendamentos/{agendamento_id}", headers=headers_cliente,
                     json={"data_hora_inicio": _iso(segunda, 10, 15)})
    assert r.status_code == 200


# ---------- cancelar ----------

def test_cancelar_com_antecedencia(client, headers_admin, headers_cliente):
    servico, prof = _cenario(client, headers_admin)
    agendamento_id = _agendar(client, headers_cliente, prof, servico,
                              _iso(_proxima_segunda(), 10)).json()["id"]

    r = client.post(f"/agendamentos/{agendamento_id}/cancelar", headers=headers_cliente)
    assert r.status_code == 200
    assert r.json()["status"] == "cancelado"


def test_cancelar_duas_vezes_retorna_409(client, headers_admin, headers_cliente):
    servico, prof = _cenario(client, headers_admin)
    agendamento_id = _agendar(client, headers_cliente, prof, servico,
                              _iso(_proxima_segunda(), 10)).json()["id"]
    client.post(f"/agendamentos/{agendamento_id}/cancelar", headers=headers_cliente)

    r = client.post(f"/agendamentos/{agendamento_id}/cancelar", headers=headers_cliente)
    assert r.status_code == 409


def test_cliente_nao_cancela_com_menos_de_2_horas(client, headers_admin, headers_cliente):
    servico, prof = _cenario(client, headers_admin)
    em_1_hora = datetime.now().replace(second=0, microsecond=0) + timedelta(hours=1)
    agendamento_id = _inserir_direto(client, "cliente@teste.com", prof, servico, em_1_hora)

    r = client.post(f"/agendamentos/{agendamento_id}/cancelar", headers=headers_cliente)
    assert r.status_code == 422


def test_admin_cancela_mesmo_com_menos_de_2_horas(client, headers_admin, headers_cliente):
    servico, prof = _cenario(client, headers_admin)
    em_1_hora = datetime.now().replace(second=0, microsecond=0) + timedelta(hours=1)
    agendamento_id = _inserir_direto(client, "cliente@teste.com", prof, servico, em_1_hora)

    r = client.post(f"/agendamentos/{agendamento_id}/cancelar", headers=headers_admin)
    assert r.status_code == 200
    assert r.json()["status"] == "cancelado"


def test_cancelamento_libera_o_horario(client, headers_admin, headers_cliente):
    servico, prof = _cenario(client, headers_admin)
    segunda = _proxima_segunda()
    agendamento_id = _agendar(client, headers_cliente, prof, servico,
                              _iso(segunda, 10)).json()["id"]
    client.post(f"/agendamentos/{agendamento_id}/cancelar", headers=headers_cliente)

    r = _agendar(client, headers_cliente, prof, servico, _iso(segunda, 10))
    assert r.status_code == 201


# ---------- status e exclusão (admin) ----------

def test_admin_altera_status(client, headers_admin, headers_cliente):
    servico, prof = _cenario(client, headers_admin)
    agendamento_id = _agendar(client, headers_cliente, prof, servico,
                              _iso(_proxima_segunda(), 10)).json()["id"]

    r = client.patch(f"/agendamentos/{agendamento_id}/status", headers=headers_admin,
                     json={"status": "concluido"})
    assert r.status_code == 200
    assert r.json()["status"] == "concluido"


def test_cliente_nao_altera_status(client, headers_admin, headers_cliente):
    servico, prof = _cenario(client, headers_admin)
    agendamento_id = _agendar(client, headers_cliente, prof, servico,
                              _iso(_proxima_segunda(), 10)).json()["id"]

    r = client.patch(f"/agendamentos/{agendamento_id}/status", headers=headers_cliente,
                     json={"status": "concluido"})
    assert r.status_code == 403


def test_status_invalido_retorna_422(client, headers_admin, headers_cliente):
    servico, prof = _cenario(client, headers_admin)
    agendamento_id = _agendar(client, headers_cliente, prof, servico,
                              _iso(_proxima_segunda(), 10)).json()["id"]

    r = client.patch(f"/agendamentos/{agendamento_id}/status", headers=headers_admin,
                     json={"status": "qualquer"})
    assert r.status_code == 422


def test_reativar_com_horario_ocupado_retorna_409(client, headers_admin, headers_cliente):
    servico, prof = _cenario(client, headers_admin)
    segunda = _proxima_segunda()
    primeiro = _agendar(client, headers_cliente, prof, servico, _iso(segunda, 10)).json()["id"]
    client.post(f"/agendamentos/{primeiro}/cancelar", headers=headers_cliente)
    _agendar(client, headers_cliente, prof, servico, _iso(segunda, 10))      # ocupa o horário

    r = client.patch(f"/agendamentos/{primeiro}/status", headers=headers_admin,
                     json={"status": "agendado"})
    assert r.status_code == 409


def test_admin_exclui_agendamento(client, headers_admin, headers_cliente):
    servico, prof = _cenario(client, headers_admin)
    agendamento_id = _agendar(client, headers_cliente, prof, servico,
                              _iso(_proxima_segunda(), 10)).json()["id"]

    assert client.delete(f"/agendamentos/{agendamento_id}",
                         headers=headers_admin).status_code == 204
    assert client.get("/agendamentos", headers=headers_admin).json() == []


def test_cliente_nao_exclui_agendamento(client, headers_admin, headers_cliente):
    servico, prof = _cenario(client, headers_admin)
    agendamento_id = _agendar(client, headers_cliente, prof, servico,
                              _iso(_proxima_segunda(), 10)).json()["id"]

    assert client.delete(f"/agendamentos/{agendamento_id}",
                         headers=headers_cliente).status_code == 403


# ---------- integridade com os outros recursos ----------

def test_nao_exclui_profissional_com_agendamentos(client, headers_admin, headers_cliente):
    servico, prof = _cenario(client, headers_admin)
    _agendar(client, headers_cliente, prof, servico, _iso(_proxima_segunda(), 10))

    assert client.delete(f"/profissionais/{prof}", headers=headers_admin).status_code == 409


def test_nao_exclui_servico_com_agendamentos(client, headers_admin, headers_cliente):
    servico, prof = _cenario(client, headers_admin)
    _agendar(client, headers_cliente, prof, servico, _iso(_proxima_segunda(), 10))

    assert client.delete(f"/servicos/{servico}", headers=headers_admin).status_code == 409
