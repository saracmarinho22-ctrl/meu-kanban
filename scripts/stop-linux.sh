#!/usr/bin/env bash
# Encerra o Meu Kanban.
set -euo pipefail

if ! docker info > /dev/null 2>&1; then
  echo "O Docker não está respondendo. Abra o Docker e tente de novo." >&2
  exit 1
fi

docker rm -f meu-kanban > /dev/null 2>&1 || true
echo "Meu Kanban encerrado."
