"""Schemas Pydantic: validam o que entra e definem o que sai da API."""
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field


# ---------- Usuários ----------

class UsuarioCreate(BaseModel):
    nome: str = Field(min_length=2, max_length=100)
    email: EmailStr
    # bcrypt só aceita até 72 bytes, por isso o limite
    senha: str = Field(min_length=8, max_length=72)
    telefone: str | None = Field(default=None, max_length=20)


class UsuarioOut(BaseModel):
    """Nunca devolve senha_hash."""
    model_config = ConfigDict(from_attributes=True)

    id: int
    nome: str
    email: EmailStr
    telefone: str | None
    perfil: str
    criado_em: datetime | None = None


class UsuarioResumo(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    nome: str


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"


# ---------- Serviços ----------

class ServicoCreate(BaseModel):
    nome: str = Field(min_length=2, max_length=100)
    duracao_min: int = Field(gt=0, le=480)     # maior que 0, até 8 horas
    preco: float = Field(ge=0)                 # zero ou mais


class ServicoUpdate(ServicoCreate):
    """PUT substitui o recurso inteiro: mesmos campos do cadastro."""


class ServicoOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)   # permite ler do objeto ORM

    id: int
    nome: str
    duracao_min: int
    preco: float


class ServicoResumo(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    nome: str


# ---------- Profissionais ----------

class ProfissionalCreate(BaseModel):
    nome: str = Field(min_length=2, max_length=100)
    especialidade: str | None = Field(default=None, max_length=100)
    ativo: bool = True
    servico_ids: list[int] = Field(default_factory=list)   # serviços que realiza (N:N)


class ProfissionalUpdate(ProfissionalCreate):
    """PUT substitui o recurso inteiro: mesmos campos do cadastro."""


class ProfissionalOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    nome: str
    especialidade: str | None
    ativo: bool                       # no banco é 0/1; aqui vira true/false
    servicos: list[ServicoResumo]


class ProfissionalResumo(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    nome: str


# ---------- Agendamentos ----------

class AgendamentoCreate(BaseModel):
    profissional_id: int
    servico_id: int
    data_hora_inicio: datetime        # o fim é calculado pela API (início + duração)
    observacao: str | None = Field(default=None, max_length=300)


class AgendamentoRemarcar(BaseModel):
    data_hora_inicio: datetime


class AgendamentoStatus(BaseModel):
    status: Literal["agendado", "concluido", "cancelado"]


class AgendamentoOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    usuario: UsuarioResumo
    profissional: ProfissionalResumo
    servico: ServicoOut
    data_hora_inicio: datetime
    data_hora_fim: datetime
    status: str
    observacao: str | None
