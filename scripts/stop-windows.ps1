# Encerra o Meu Kanban.
docker info *> $null
if ($LASTEXITCODE -ne 0) {
  Write-Host "O Docker não está respondendo. Abra o Docker Desktop e tente de novo."
  exit 1
}

docker rm -f meu-kanban *> $null
Write-Host "Meu Kanban encerrado."
exit 0
