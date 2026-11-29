"""Testes unitários das regras PURAS (sem banco, sem HTTP).

As datas são fixas e a "hora atual" é passada por parâmetro, então os testes
dão sempre o mesmo resultado, em qualquer dia em que forem executados.
Referência: 07/12/2026 é segunda-feira; 06/12/2026 é domingo.
"""
from datetime import date, datetime, timedelta

from app.services import regras_agendamento as regras

SEGUNDA = date(2026, 12, 7)
DOMINGO = date(2026, 12, 6)


def dt(dia, hora, minuto=0):
    return datetime(dia.year, dia.month, dia.day, hora, minuto)


# ---------- RN05: sobreposição de intervalos ----------

def test_sobreposicao_parcial_conflita():
    assert regras.intervalos_se_sobrepoem(
        dt(SEGUNDA, 14, 0), dt(SEGUNDA, 14, 30), dt(SEGUNDA, 14, 15), dt(SEGUNDA, 14, 45))


def test_intervalo_contido_conflita():
    assert regras.intervalos_se_sobrepoem(
        dt(SEGUNDA, 14, 0), dt(SEGUNDA, 15, 0), dt(SEGUNDA, 14, 15), dt(SEGUNDA, 14, 30))


def test_mesmo_horario_conflita():
    assert regras.intervalos_se_sobrepoem(
        dt(SEGUNDA, 10, 0), dt(SEGUNDA, 10, 30), dt(SEGUNDA, 10, 0), dt(SEGUNDA, 10, 30))


def test_horarios_colados_nao_conflitam():
    # 14:00-14:30 e 14:30-15:00: o fim de um é o início do outro
    assert not regras.intervalos_se_sobrepoem(
        dt(SEGUNDA, 14, 0), dt(SEGUNDA, 14, 30), dt(SEGUNDA, 14, 30), dt(SEGUNDA, 15, 0))


def test_horarios_separados_nao_conflitam():
    assert not regras.intervalos_se_sobrepoem(
        dt(SEGUNDA, 9, 0), dt(SEGUNDA, 9, 30), dt(SEGUNDA, 16, 0), dt(SEGUNDA, 16, 30))


# ---------- RN04: expediente ----------

def test_dentro_do_expediente():
    assert regras.dentro_do_expediente(dt(SEGUNDA, 9, 0), dt(SEGUNDA, 9, 30))


def test_termina_exatamente_no_fechamento_e_valido():
    assert regras.dentro_do_expediente(dt(SEGUNDA, 17, 30), dt(SEGUNDA, 18, 0))


def test_antes_da_abertura_e_invalido():
    assert not regras.dentro_do_expediente(dt(SEGUNDA, 8, 30), dt(SEGUNDA, 9, 0))


def test_termina_depois_do_fechamento_e_invalido():
    assert not regras.dentro_do_expediente(dt(SEGUNDA, 17, 45), dt(SEGUNDA, 18, 15))


def test_domingo_e_invalido():
    assert not regras.dentro_do_expediente(dt(DOMINGO, 10, 0), dt(DOMINGO, 10, 30))


def test_sabado_e_valido():
    sabado = date(2026, 12, 12)
    assert regras.dentro_do_expediente(dt(sabado, 10, 0), dt(sabado, 10, 30))


# ---------- RN06: cancelamento com antecedência ----------

def test_cancelar_com_3_horas_pode():
    agora = dt(SEGUNDA, 10, 0)
    assert regras.pode_cancelar(agora + timedelta(hours=3), agora)


def test_cancelar_exatamente_2_horas_pode():
    agora = dt(SEGUNDA, 10, 0)
    assert regras.pode_cancelar(agora + timedelta(hours=2), agora)


def test_cancelar_com_1_hora_nao_pode():
    agora = dt(SEGUNDA, 10, 0)
    assert not regras.pode_cancelar(agora + timedelta(hours=1), agora)


# ---------- Utilitários ----------

def test_calcular_fim_soma_a_duracao():
    assert regras.calcular_fim(dt(SEGUNDA, 10, 0), 45) == dt(SEGUNDA, 10, 45)


def test_normalizar_remove_segundos():
    assert regras.normalizar(datetime(2026, 12, 7, 10, 0, 59, 123)) == dt(SEGUNDA, 10, 0)


# ---------- Grade de horários livres ----------

def test_grade_de_um_dia_livre():
    agora = dt(SEGUNDA, 0, 0) - timedelta(days=1)       # "ontem": tudo no futuro
    horarios = regras.gerar_horarios_livres(SEGUNDA, 30, [], agora)
    assert horarios[0] == "09:00"
    assert horarios[-1] == "17:30"
    assert len(horarios) == 18


def test_horario_ocupado_nao_aparece():
    agora = dt(SEGUNDA, 0, 0) - timedelta(days=1)
    ocupados = [(dt(SEGUNDA, 10, 0), dt(SEGUNDA, 10, 30))]
    horarios = regras.gerar_horarios_livres(SEGUNDA, 30, ocupados, agora)
    assert "10:00" not in horarios
    assert "09:30" in horarios and "10:30" in horarios


def test_servico_longo_respeita_horarios_vizinhos():
    # Serviço de 60 min: 09:30-10:30 invade o 10:00 ocupado; 10:30 já está livre
    agora = dt(SEGUNDA, 0, 0) - timedelta(days=1)
    ocupados = [(dt(SEGUNDA, 10, 0), dt(SEGUNDA, 10, 30))]
    horarios = regras.gerar_horarios_livres(SEGUNDA, 60, ocupados, agora)
    assert "09:30" not in horarios and "10:00" not in horarios
    assert "09:00" in horarios and "10:30" in horarios
    assert horarios[-1] == "17:00"            # 17:00-18:00 ainda cabe


def test_horarios_passados_do_dia_nao_aparecem():
    agora = dt(SEGUNDA, 12, 10)
    horarios = regras.gerar_horarios_livres(SEGUNDA, 30, [], agora)
    assert horarios[0] == "12:30"


def test_domingo_nao_tem_horarios():
    agora = dt(DOMINGO, 0, 0) - timedelta(days=1)
    assert regras.gerar_horarios_livres(DOMINGO, 30, [], agora) == []
