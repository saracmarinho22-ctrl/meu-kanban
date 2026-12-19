"""O backend precisa servir o frontend completo em "/"."""

import re

import pytest
from fastapi.testclient import TestClient

from app.main import PASTA_FRONTEND, app

cliente = TestClient(app)
PAGINA = (PASTA_FRONTEND / "index.html").read_text(encoding="utf-8")
RECURSOS = re.findall(r'(?:src|href)="(src/[^"]+)"', PAGINA)


def test_raiz_entrega_a_pagina():
    resposta = cliente.get("/")
    assert resposta.status_code == 200
    assert resposta.headers["content-type"].startswith("text/html")
    assert resposta.content == (PASTA_FRONTEND / "index.html").read_bytes()


def test_pagina_referencia_estilos_e_scripts():
    assert "src/css/style.css" in RECURSOS
    assert "src/js/app.js" in RECURSOS


@pytest.mark.parametrize("caminho", RECURSOS)
def test_recursos_da_pagina_sao_entregues(caminho):
    resposta = cliente.get(f"/{caminho}")
    assert resposta.status_code == 200
    assert resposta.content == (PASTA_FRONTEND / caminho).read_bytes()


def test_navegador_revalida_os_arquivos():
    primeira = cliente.get("/src/js/app.js")
    assert primeira.headers["cache-control"] == "no-cache"

    segunda = cliente.get("/src/js/app.js", headers={"If-None-Match": primeira.headers["etag"]})
    assert segunda.status_code == 304
    assert segunda.headers["cache-control"] == "no-cache"


@pytest.mark.parametrize("caminho", ["/nao-existe.js", "/..%2fbackend/app/main.py", "/%2e%2e/CLAUDE.md"])
def test_fora_do_frontend_responde_404(caminho):
    assert cliente.get(caminho).status_code == 404
