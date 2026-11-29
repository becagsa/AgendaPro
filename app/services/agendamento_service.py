"""Regras de negócio dos agendamentos que dependem do banco de dados.

Os routers só recebem a requisição e chamam estas funções (separação de
responsabilidades). Códigos de erro usados:
  404 = não existe | 409 = conflito com o que já existe | 422 = dado inválido para a regra.
"""
from datetime import date, datetime, time, timedelta

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Agendamento, Profissional, Servico
from app.services import regras_agendamento as regras

ERRO_REGRA = 422


def buscar_profissional_e_servico(db: Session, profissional_id: int,
                                  servico_id: int) -> tuple[Profissional, Servico]:
    """RN01 e RN02: ambos existem, o profissional está ativo e realiza o serviço."""
    profissional = db.get(Profissional, profissional_id)
    if profissional is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Profissional não encontrado")

    servico = db.get(Servico, servico_id)
    if servico is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Serviço não encontrado")

    if not profissional.ativo:
        raise HTTPException(ERRO_REGRA, "Este profissional está inativo")

    if servico not in profissional.servicos:
        raise HTTPException(ERRO_REGRA, "Este profissional não realiza o serviço escolhido")

    return profissional, servico


def existe_conflito(db: Session, profissional_id: int, inicio: datetime, fim: datetime,
                    ignorar_id: int | None = None) -> bool:
    """RN05: há agendamento ATIVO do mesmo profissional que se sobreponha ao intervalo?"""
    consulta = select(Agendamento.id).where(
        Agendamento.profissional_id == profissional_id,
        Agendamento.status == "agendado",
        Agendamento.data_hora_inicio < fim,
        Agendamento.data_hora_fim > inicio,
    ).limit(1)

    if ignorar_id is not None:          # ao remarcar, o próprio agendamento não conta
        consulta = consulta.where(Agendamento.id != ignorar_id)

    return db.scalar(consulta) is not None


def validar_horario(db: Session, profissional: Profissional, servico: Servico,
                    inicio: datetime, ignorar_id: int | None = None,
                    agora: datetime | None = None) -> tuple[datetime, datetime]:
    """Aplica RN03 (futuro), RN04 (expediente) e RN05 (conflito).

    Devolve (início, fim) normalizados. O fim é calculado pela API.
    """
    agora = agora or datetime.now()
    inicio = regras.normalizar(inicio)
    fim = regras.calcular_fim(inicio, servico.duracao_min)

    if inicio <= agora:
        raise HTTPException(ERRO_REGRA, "O horário escolhido já passou")

    if not regras.dentro_do_expediente(inicio, fim):
        raise HTTPException(ERRO_REGRA, regras.descricao_expediente())

    if existe_conflito(db, profissional.id, inicio, fim, ignorar_id):
        raise HTTPException(
            status.HTTP_409_CONFLICT,
            "Horário indisponível: o profissional já tem agendamento nesse período",
        )

    return inicio, fim


def listar_horarios_livres(db: Session, profissional_id: int, servico_id: int,
                           dia: date, agora: datetime | None = None) -> list[str]:
    _, servico = buscar_profissional_e_servico(db, profissional_id, servico_id)

    inicio_dia = datetime.combine(dia, time.min)
    fim_dia = inicio_dia + timedelta(days=1)

    linhas = db.execute(
        select(Agendamento.data_hora_inicio, Agendamento.data_hora_fim).where(
            Agendamento.profissional_id == profissional_id,
            Agendamento.status == "agendado",
            Agendamento.data_hora_inicio < fim_dia,
            Agendamento.data_hora_fim > inicio_dia,
        )
    ).all()
    ocupados = [(inicio, fim) for inicio, fim in linhas]

    return regras.gerar_horarios_livres(
        dia, servico.duracao_min, ocupados, agora or datetime.now()
    )
