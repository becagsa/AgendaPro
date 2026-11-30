"""Cria o app, as tabelas, registra os routers e serve o front-end."""
import mimetypes
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles

from app.database import Base, engine
from app.routers import agendamentos, auth, profissionais, servicos

# No Windows, o registro do sistema às vezes associa ".js" a "text/plain" e o
# navegador RECUSA executar módulos JavaScript com esse tipo (a tela fica "morta").
# Fixamos os tipos corretos antes de servir o front-end.
mimetypes.add_type("text/javascript", ".js")
mimetypes.add_type("text/css", ".css")


@asynccontextmanager
async def lifespan(_: FastAPI):
    Base.metadata.create_all(bind=engine)   # cria as tabelas se ainda não existirem
    yield


app = FastAPI(
    title="AgendaPro",
    description="API de agendamento para barbearias, salões e clínicas.",
    version="1.0.0",
    lifespan=lifespan,
)

# --- Routers da API ---
app.include_router(auth.router)
app.include_router(servicos.router)
app.include_router(profissionais.router)
app.include_router(agendamentos.router)


@app.get("/health", tags=["Sistema"])
def health():
    return {"status": "ok"}


# --- Front-end (DEVE ser a última linha: o "/" captura o que sobrou) ---
FRONTEND = Path(__file__).resolve().parent.parent / "frontend"
app.mount("/", StaticFiles(directory=FRONTEND, html=True), name="frontend")
