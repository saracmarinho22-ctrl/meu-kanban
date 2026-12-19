#!/usr/bin/env bash
# Constrói a imagem e inicia o Meu Kanban em http://localhost:8000.
set -euo pipefail
cd "$(dirname "$0")/.."

if ! docker info > /dev/null 2>&1; then
  echo "O Docker não está respondendo. Abra o Docker e tente de novo." >&2
  exit 1
fi

docker build -t meu-kanban .
docker rm -f meu-kanban > /dev/null 2>&1 || true

opcoes=(-d --name meu-kanban -p 127.0.0.1:8000:8000)
if [ -f .env ]; then opcoes+=(--env-file .env); fi
docker run "${opcoes[@]}" meu-kanban > /dev/null

for _ in $(seq 30); do
  if curl -fs -o /dev/null http://localhost:8000; then
    echo "Meu Kanban no ar: http://localhost:8000"
    exit 0
  fi
  sleep 1
done

echo "O app não respondeu. Veja o motivo com: docker logs meu-kanban" >&2
exit 1
