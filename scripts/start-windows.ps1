# Constrói a imagem e inicia o Meu Kanban em http://localhost:8000.
$raiz = Split-Path $PSScriptRoot -Parent

docker info *> $null
if ($LASTEXITCODE -ne 0) {
  Write-Host "O Docker não está respondendo. Abra o Docker Desktop e tente de novo."
  exit 1
}

docker build -t meu-kanban $raiz
if ($LASTEXITCODE -ne 0) { exit 1 }
docker rm -f meu-kanban *> $null

$opcoes = @("-d", "--name", "meu-kanban", "-p", "127.0.0.1:8000:8000")
$arquivoEnv = Join-Path $raiz ".env"
if (Test-Path $arquivoEnv) { $opcoes += @("--env-file", $arquivoEnv) }
docker run @opcoes meu-kanban | Out-Null
if ($LASTEXITCODE -ne 0) { exit 1 }

foreach ($tentativa in 1..30) {
  try {
    Invoke-WebRequest http://localhost:8000 -UseBasicParsing -TimeoutSec 5 | Out-Null
    Write-Host "Meu Kanban no ar: http://localhost:8000"
    exit 0
  } catch {
    Start-Sleep -Seconds 1
  }
}

Write-Host "O app não respondeu. Veja o motivo com: docker logs meu-kanban"
exit 1
