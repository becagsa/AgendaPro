"""Regras de negócio PURAS dos agendamentos.

Aqui não há banco de dados nem HTTP: só cálculos com datas. Por isso são fáceis
de testar (ver tests/test_regras_agendamento.py).

Convenção: todos os horários são "locais" (sem fuso), como o front envia.
"""
from datetime import date, datetime, time, timedelta

# ---- Parâmetros do negócio (RN03, RN04, RN06) ----
HORA_ABERTURA = time(9, 0)
HORA_FECHAMENTO = time(18, 0)
DIAS_ATENDIMENTO = (0, 1, 2, 3, 4, 5)        # segunda (0) a sábado (5)
PASSO_MINUTOS = 30                            # intervalo da grade de horários
ANTECEDENCIA_CANCELAMENTO = timedelta(hours=2)


def normalizar(momento: datetime) -> datetime:
    """Remove fuso, segundos e microssegundos (a agenda trabalha em minutos)."""
    return momento.replace(tzinfo=None, second=0, microsecond=0)


def calcular_fim(inicio: datetime, duracao_min: int) -> datetime:
    return inicio + timedelta(minutes=duracao_min)


def intervalos_se_sobrepoem(ini_a: datetime, fim_a: datetime,
                            ini_b: datetime, fim_b: datetime) -> bool:
    """Dois intervalos se sobrepõem quando cada um começa antes de o outro terminar.

    Usamos < e > (sem igual) de propósito: 14:00-14:30 e 14:30-15:00 NÃO conflitam.
    """
    return ini_a < fim_b and fim_a > ini_b


def descricao_expediente() -> str:
    return (f"Fora do expediente. Atendemos de segunda a sábado, das "
            f"{HORA_ABERTURA:%H:%M} às {HORA_FECHAMENTO:%H:%M}.")


def dentro_do_expediente(inicio: datetime, fim: datetime) -> bool:
    if inicio.weekday() not in DIAS_ATENDIMENTO:
        return False
    if fim.date() != inicio.date():          # não pode atravessar a meia-noite
        return False
    return HORA_ABERTURA <= inicio.time() and fim.time() <= HORA_FECHAMENTO


def pode_cancelar(inicio: datetime, agora: datetime) -> bool:
    """Cliente só cancela com pelo menos 2 horas de antecedência."""
    return inicio - agora >= ANTECEDENCIA_CANCELAMENTO


def gerar_horarios_livres(dia: date, duracao_min: int,
                          ocupados: list[tuple[datetime, datetime]],
                          agora: datetime) -> list[str]:
    """Grade de horários ("09:00", "09:30"...) livres para um profissional num dia."""
    if dia.weekday() not in DIAS_ATENDIMENTO:
        return []

    livres: list[str] = []
    atual = datetime.combine(dia, HORA_ABERTURA)
    limite = datetime.combine(dia, HORA_FECHAMENTO)

    while calcular_fim(atual, duracao_min) <= limite:
        fim = calcular_fim(atual, duracao_min)
        no_futuro = atual > agora
        sem_conflito = not any(
            intervalos_se_sobrepoem(atual, fim, ini_o, fim_o) for ini_o, fim_o in ocupados
        )
        if no_futuro and sem_conflito:
            livres.append(atual.strftime("%H:%M"))
        atual += timedelta(minutes=PASSO_MINUTOS)

    return livres
