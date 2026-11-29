"""Agendamentos.

Cliente: vê e altera apenas os PRÓPRIOS agendamentos.
Administrador: vê e gerencia todos.
As regras de negócio ficam em app/services (este arquivo só recebe e responde).
"""
from datetime import date, datetime

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.database import get_db
from app.models import Agendamento, Usuario
from app.schemas import (AgendamentoCreate, AgendamentoOut, AgendamentoRemarcar,
                         AgendamentoStatus)
from app.security import somente_admin, usuario_atual
from app.services import agendamento_service as svc
from app.services import regras_agendamento as regras

router = APIRouter(prefix="/agendamentos", tags=["Agendamentos"])

# Carrega usuário, profissional e serviço junto com o agendamento
_CARREGAR_RELACOES = (
    joinedload(Agendamento.usuario),
    joinedload(Agendamento.profissional),
    joinedload(Agendamento.servico),
)


def _buscar_do_usuario(db: Session, agendamento_id: int, usuario: Usuario) -> Agendamento:
    """Admin acessa qualquer um; cliente só os seus (os de outros 'não existem')."""
    agendamento = db.get(Agendamento, agendamento_id)
    if agendamento is None or (
        usuario.perfil != "admin" and agendamento.usuario_id != usuario.id
    ):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Agendamento não encontrado")
    return agendamento


# ATENÇÃO: esta rota vem ANTES das rotas com /{agendamento_id}
@router.get("/horarios-livres", response_model=list[str])
def horarios_livres(profissional_id: int, servico_id: int, data: date,
                    db: Session = Depends(get_db), _: Usuario = Depends(usuario_atual)):
    """Horários livres ("09:00", "09:30"...) de um profissional em um dia."""
    return svc.listar_horarios_livres(db, profissional_id, servico_id, data)


@router.get("", response_model=list[AgendamentoOut])
def listar(db: Session = Depends(get_db), usuario: Usuario = Depends(usuario_atual)):
    """Cliente: seus agendamentos. Admin: todos."""
    consulta = (select(Agendamento)
                .options(*_CARREGAR_RELACOES)
                .order_by(Agendamento.data_hora_inicio))
    if usuario.perfil != "admin":
        consulta = consulta.where(Agendamento.usuario_id == usuario.id)
    return db.scalars(consulta).all()


@router.post("", response_model=AgendamentoOut, status_code=status.HTTP_201_CREATED)
def criar(dados: AgendamentoCreate, db: Session = Depends(get_db),
          usuario: Usuario = Depends(usuario_atual)):
    """Cria um agendamento aplicando todas as regras de negócio."""
    profissional, servico = svc.buscar_profissional_e_servico(
        db, dados.profissional_id, dados.servico_id)
    inicio, fim = svc.validar_horario(db, profissional, servico, dados.data_hora_inicio)

    agendamento = Agendamento(
        usuario_id=usuario.id,
        profissional_id=profissional.id,
        servico_id=servico.id,
        data_hora_inicio=inicio,
        data_hora_fim=fim,
        observacao=dados.observacao or None,
    )
    db.add(agendamento)
    db.commit()
    db.refresh(agendamento)
    return agendamento


@router.patch("/{agendamento_id}", response_model=AgendamentoOut)
def remarcar(agendamento_id: int, dados: AgendamentoRemarcar,
             db: Session = Depends(get_db), usuario: Usuario = Depends(usuario_atual)):
    """Remarca para um novo horário (mesmas regras da criação)."""
    agendamento = _buscar_do_usuario(db, agendamento_id, usuario)

    if agendamento.status != "agendado":
        raise HTTPException(
            status.HTTP_409_CONFLICT,
            "Só é possível remarcar agendamentos com status 'agendado'",
        )

    inicio, fim = svc.validar_horario(
        db, agendamento.profissional, agendamento.servico,
        dados.data_hora_inicio, ignorar_id=agendamento.id)

    agendamento.data_hora_inicio = inicio
    agendamento.data_hora_fim = fim
    db.commit()
    db.refresh(agendamento)
    return agendamento


@router.post("/{agendamento_id}/cancelar", response_model=AgendamentoOut)
def cancelar(agendamento_id: int, db: Session = Depends(get_db),
             usuario: Usuario = Depends(usuario_atual)):
    """Cancela. Cliente: com no mínimo 2 horas de antecedência. Admin: sem limite."""
    agendamento = _buscar_do_usuario(db, agendamento_id, usuario)

    if agendamento.status != "agendado":
        raise HTTPException(
            status.HTTP_409_CONFLICT,
            f"Não é possível cancelar: o agendamento está '{agendamento.status}'",
        )

    if usuario.perfil != "admin" and not regras.pode_cancelar(
            agendamento.data_hora_inicio, datetime.now()):
        raise HTTPException(
            svc.ERRO_REGRA,
            "O cancelamento só é permitido com pelo menos 2 horas de antecedência",
        )

    agendamento.status = "cancelado"
    db.commit()
    db.refresh(agendamento)
    return agendamento


@router.patch("/{agendamento_id}/status", response_model=AgendamentoOut)
def alterar_status(agendamento_id: int, dados: AgendamentoStatus,
                   db: Session = Depends(get_db), _: Usuario = Depends(somente_admin)):
    """Altera o status (admin): agendado, concluido ou cancelado."""
    agendamento = db.get(Agendamento, agendamento_id)
    if agendamento is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Agendamento não encontrado")

    # Reativar um agendamento cancelado não pode gerar choque de horários
    if dados.status == "agendado" and svc.existe_conflito(
            db, agendamento.profissional_id, agendamento.data_hora_inicio,
            agendamento.data_hora_fim, ignorar_id=agendamento.id):
        raise HTTPException(
            status.HTTP_409_CONFLICT,
            "Não é possível reativar: já existe outro agendamento nesse horário",
        )

    agendamento.status = dados.status
    db.commit()
    db.refresh(agendamento)
    return agendamento


@router.delete("/{agendamento_id}", status_code=status.HTTP_204_NO_CONTENT)
def excluir(agendamento_id: int, db: Session = Depends(get_db),
            _: Usuario = Depends(somente_admin)):
    """Exclui definitivamente (admin)."""
    agendamento = db.get(Agendamento, agendamento_id)
    if agendamento is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Agendamento não encontrado")

    db.delete(agendamento)
    db.commit()
