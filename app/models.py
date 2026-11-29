"""Modelos ORM. Espelham o script sql/01_criar_banco.sql."""
from datetime import datetime

from sqlalchemy import (CheckConstraint, DateTime, ForeignKey, Integer, String,
                        Float, func)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base

'classe usuario'
class Usuario(Base):
    __tablename__ = "usuarios"
    __table_args__ = (CheckConstraint("perfil IN ('cliente', 'admin')", name="ck_perfil"),)

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    nome: Mapped[str] = mapped_column(String, nullable=False)
    email: Mapped[str] = mapped_column(String, unique=True, nullable=False)
    senha_hash: Mapped[str] = mapped_column(String, nullable=False)
    telefone: Mapped[str | None] = mapped_column(String)
    perfil: Mapped[str] = mapped_column(String, nullable=False, default="cliente")
    criado_em: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())

    agendamentos: Mapped[list["Agendamento"]] = relationship(back_populates="usuario")


'classe profissional'
class Profissional(Base):
    __tablename__ = "profissionais"
    __table_args__ = (CheckConstraint("ativo IN (0, 1)", name="ck_ativo"),)

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    nome: Mapped[str] = mapped_column(String, nullable=False)
    especialidade: Mapped[str | None] = mapped_column(String)
    ativo: Mapped[int] = mapped_column(Integer, nullable=False, default=1)

    servicos: Mapped[list["Servico"]] = relationship(
        secondary="profissional_servico", back_populates="profissionais")
    agendamentos: Mapped[list["Agendamento"]] = relationship(back_populates="profissional")


'classe servico'
class Servico(Base):
    __tablename__ = "servicos"
    __table_args__ = (
        CheckConstraint("duracao_min > 0", name="ck_duracao"),
        CheckConstraint("preco >= 0", name="ck_preco"),
    )

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    nome: Mapped[str] = mapped_column(String, unique=True, nullable=False)
    duracao_min: Mapped[int] = mapped_column(Integer, nullable=False)
    preco: Mapped[float] = mapped_column(Float, nullable=False)

    profissionais: Mapped[list[Profissional]] = relationship(
        secondary="profissional_servico", back_populates="servicos")
    agendamentos: Mapped[list["Agendamento"]] = relationship(back_populates="servico")

'classe profissional servico'
class ProfissionalServico(Base):
    """Tabela de ligação N:N entre profissionais e serviços."""
    __tablename__ = "profissional_servico"

    profissional_id: Mapped[int] = mapped_column(
        ForeignKey("profissionais.id", ondelete="CASCADE"), primary_key=True)
    servico_id: Mapped[int] = mapped_column(
        ForeignKey("servicos.id", ondelete="CASCADE"), primary_key=True)


'classe agendamento'
class Agendamento(Base):
    __tablename__ = "agendamentos"
    __table_args__ = (
        CheckConstraint("status IN ('agendado', 'concluido', 'cancelado')", name="ck_status"),
        CheckConstraint("data_hora_fim > data_hora_inicio", name="ck_intervalo"),
    )

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    usuario_id: Mapped[int] = mapped_column(
        ForeignKey("usuarios.id", ondelete="RESTRICT"), nullable=False)
    profissional_id: Mapped[int] = mapped_column(
        ForeignKey("profissionais.id", ondelete="RESTRICT"), nullable=False)
    servico_id: Mapped[int] = mapped_column(
        ForeignKey("servicos.id", ondelete="RESTRICT"), nullable=False)
    data_hora_inicio: Mapped[datetime] = mapped_column(DateTime, nullable=False)
    data_hora_fim: Mapped[datetime] = mapped_column(DateTime, nullable=False)
    status: Mapped[str] = mapped_column(String, nullable=False, default="agendado")
    observacao: Mapped[str | None] = mapped_column(String)
    criado_em: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())

    usuario: Mapped[Usuario] = relationship(back_populates="agendamentos")
    profissional: Mapped[Profissional] = relationship(back_populates="agendamentos")
    servico: Mapped[Servico] = relationship(back_populates="agendamentos")
