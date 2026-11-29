"""CRUD de profissionais (quem atende) e os serviços que cada um realiza (N:N).

Leitura (GET): qualquer usuário logado.
Escrita (POST, PUT, DELETE): somente administrador.
"""
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, selectinload

from app.database import get_db
from app.models import Agendamento, Profissional, Servico, Usuario
from app.schemas import ProfissionalCreate, ProfissionalOut, ProfissionalUpdate
from app.security import somente_admin, usuario_atual

router = APIRouter(prefix="/profissionais", tags=["Profissionais"])


# ---------- funções auxiliares ----------

def _buscar_ou_404(db: Session, profissional_id: int) -> Profissional:
    profissional = db.get(Profissional, profissional_id)
    if profissional is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Profissional não encontrado")
    return profissional


def _buscar_servicos(db: Session, servico_ids: list[int]) -> list[Servico]:
    """Converte a lista de ids recebida em objetos Servico (e confere se existem)."""
    ids = set(servico_ids)
    if not ids:
        return []

    servicos = list(db.scalars(select(Servico).where(Servico.id.in_(list(ids)))).all())
    if len(servicos) != len(ids):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Um ou mais serviços informados não existem")
    return servicos


# ---------- rotas ----------

@router.get("", response_model=list[ProfissionalOut])
def listar(db: Session = Depends(get_db), _: Usuario = Depends(usuario_atual)):
    """Lista todos os profissionais, com os serviços que cada um realiza."""
    consulta = (select(Profissional)
                .options(selectinload(Profissional.servicos))
                .order_by(Profissional.nome))
    return db.scalars(consulta).all()


@router.get("/{profissional_id}", response_model=ProfissionalOut)
def obter(profissional_id: int, db: Session = Depends(get_db),
          _: Usuario = Depends(usuario_atual)):
    return _buscar_ou_404(db, profissional_id)


@router.post("", response_model=ProfissionalOut, status_code=status.HTTP_201_CREATED)
def criar(dados: ProfissionalCreate, db: Session = Depends(get_db),
          _: Usuario = Depends(somente_admin)):
    """Cadastra um profissional (admin). `servico_ids` define o que ele realiza."""
    profissional = Profissional(
        nome=dados.nome,
        especialidade=dados.especialidade or None,
        ativo=int(dados.ativo),                      # bool da API -> 0/1 do banco
        servicos=_buscar_servicos(db, dados.servico_ids),
    )
    db.add(profissional)
    db.commit()
    db.refresh(profissional)
    return profissional


@router.put("/{profissional_id}", response_model=ProfissionalOut)
def atualizar(profissional_id: int, dados: ProfissionalUpdate,
              db: Session = Depends(get_db), _: Usuario = Depends(somente_admin)):
    """Substitui os dados do profissional, inclusive a lista de serviços (admin)."""
    profissional = _buscar_ou_404(db, profissional_id)

    profissional.nome = dados.nome
    profissional.especialidade = dados.especialidade or None
    profissional.ativo = int(dados.ativo)
    profissional.servicos = _buscar_servicos(db, dados.servico_ids)

    db.commit()
    db.refresh(profissional)
    return profissional


@router.delete("/{profissional_id}", status_code=status.HTTP_204_NO_CONTENT)
def excluir(profissional_id: int, db: Session = Depends(get_db),
            _: Usuario = Depends(somente_admin)):
    """Exclui o profissional (admin). Quem tem agendamentos deve ser desativado."""
    profissional = _buscar_ou_404(db, profissional_id)

    em_uso = db.scalar(
        select(Agendamento.id).where(Agendamento.profissional_id == profissional_id).limit(1)
    )
    if em_uso is not None:
        raise HTTPException(
            status.HTTP_409_CONFLICT,
            "Este profissional possui agendamentos. Desative-o em vez de excluir.",
        )

    try:
        db.delete(profissional)
        db.commit()
    except IntegrityError:           # rede de segurança: o banco também protege
        db.rollback()
        raise HTTPException(status.HTTP_409_CONFLICT, "Profissional em uso, exclusão negada")
