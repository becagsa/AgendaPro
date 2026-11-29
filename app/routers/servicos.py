"""
Leitura (GET): qualquer usuário logado.
Escrita (POST, PUT, DELETE): somente administrador.
"""
#imports
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Agendamento, Servico, Usuario
from app.schemas import ServicoCreate, ServicoOut, ServicoUpdate
from app.security import somente_admin, usuario_atual

router = APIRouter(prefix="/servicos", tags=["Serviços"])


# ---------- funções auxiliares (evitam repetir código) ----------

def _buscar_ou_404(db: Session, servico_id: int) -> Servico:
    servico = db.get(Servico, servico_id)
    if servico is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Serviço não encontrado")
    return servico


def _nome_em_uso(db: Session, nome: str, ignorar_id: int | None = None) -> bool:
    """True se já existe OUTRO serviço com esse nome."""
    consulta = select(Servico).where(Servico.nome == nome)
    if ignorar_id is not None:
        consulta = consulta.where(Servico.id != ignorar_id)
    return db.scalar(consulta) is not None


# ---------- rotas ----------
# quem pode

@router.get("", response_model=list[ServicoOut])
def listar(db: Session = Depends(get_db), _: Usuario = Depends(usuario_atual)):
    return db.scalars(select(Servico).order_by(Servico.nome)).all()


@router.get("/{servico_id}", response_model=ServicoOut)
def obter(servico_id: int, db: Session = Depends(get_db),
          _: Usuario = Depends(usuario_atual)):
    return _buscar_ou_404(db, servico_id)

#admin
@router.post("", response_model=ServicoOut, status_code=status.HTTP_201_CREATED)
def criar(dados: ServicoCreate, db: Session = Depends(get_db),
          _: Usuario = Depends(somente_admin)):
    if _nome_em_uso(db, dados.nome):
        raise HTTPException(status.HTTP_409_CONFLICT, "Já existe um serviço com esse nome")

    servico = Servico(nome=dados.nome, duracao_min=dados.duracao_min, preco=dados.preco)
    db.add(servico)
    db.commit()
    db.refresh(servico)
    return servico


@router.put("/{servico_id}", response_model=ServicoOut)
def atualizar(servico_id: int, dados: ServicoUpdate, db: Session = Depends(get_db),
              _: Usuario = Depends(somente_admin)):
    servico = _buscar_ou_404(db, servico_id)

    if _nome_em_uso(db, dados.nome, ignorar_id=servico_id):
        raise HTTPException(status.HTTP_409_CONFLICT, "Já existe um serviço com esse nome")

    servico.nome = dados.nome
    servico.duracao_min = dados.duracao_min
    servico.preco = dados.preco
    db.commit()
    db.refresh(servico)
    return servico

# oque pode dar errado e qual status
@router.delete("/{servico_id}", status_code=status.HTTP_204_NO_CONTENT)
def excluir(servico_id: int, db: Session = Depends(get_db),
            _: Usuario = Depends(somente_admin)):
    servico = _buscar_ou_404(db, servico_id)

    # Regra: serviço com agendamentos não pode ser apagado (preserva o histórico).
    em_uso = db.scalar(
        select(Agendamento.id).where(Agendamento.servico_id == servico_id).limit(1)
    )
    if em_uso is not None:
        raise HTTPException(
            status.HTTP_409_CONFLICT,
            "Este serviço possui agendamentos e não pode ser excluído",
        )

    try:
        db.delete(servico)
        db.commit()
    except IntegrityError:           # rede de segurança: o banco também protege
        db.rollback()
        raise HTTPException(status.HTTP_409_CONFLICT, "Serviço em uso, exclusão negada")