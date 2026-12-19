FROM python:3.13-slim AS base

COPY --from=ghcr.io/astral-sh/uv:0.14.0 /uv /bin/uv

# Usa o Python da imagem, sem baixar outro.
ENV UV_PYTHON_DOWNLOADS=never UV_COMPILE_BYTECODE=1 UV_LINK_MODE=copy
# Sem isto, o LiteLLM baixa uma tabela de preços da internet ao iniciar.
ENV LITELLM_LOCAL_MODEL_COST_MAP=True

# As dependências ficam em uma camada própria, refeita só quando mudam.
WORKDIR /app/backend
COPY backend/pyproject.toml backend/uv.lock backend/.python-version ./
RUN uv sync --frozen --no-dev --no-cache

COPY backend/app ./app
COPY frontend /app/frontend

# Testes do backend: docker build --target testes --progress plain .
FROM base AS testes
RUN uv sync --frozen --no-cache
COPY backend/tests ./tests
RUN .venv/bin/pytest

# Imagem do app. Precisa ser a última etapa, que é a construída por padrão.
FROM base AS app
RUN useradd --no-create-home kanban
USER kanban

EXPOSE 8000
CMD [".venv/bin/uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
