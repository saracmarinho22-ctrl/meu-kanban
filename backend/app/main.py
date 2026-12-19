"""Servidor do Meu Kanban: entrega o frontend como arquivos estáticos e responde ao chat."""

from pathlib import Path

from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles

from app.chat import rota as rota_chat

PASTA_FRONTEND = Path(__file__).resolve().parents[2] / "frontend"


class ArquivosRevalidados(StaticFiles):
    """Faz o navegador conferir se há versão nova antes de usar o cache.

    Os scripts do frontend dependem uns dos outros: misturar um arquivo antigo
    do cache com outros novos quebraria o app depois de uma atualização.
    """

    def file_response(self, *args, **kwargs):
        resposta = super().file_response(*args, **kwargs)
        resposta.headers["Cache-Control"] = "no-cache"
        return resposta


app = FastAPI(title="Meu Kanban")
app.include_router(rota_chat)

# Fica por último: em "/", capturaria as rotas declaradas depois dele.
app.mount("/", ArquivosRevalidados(directory=PASTA_FRONTEND, html=True), name="frontend")
