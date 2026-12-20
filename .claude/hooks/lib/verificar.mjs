// Decide quais testes rodar ao fim do trabalho do Claude. Usado por testes-ao-parar.mjs.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const SCRIPTS_DE_TESTE = ".claude/skills/kanban-padroes/scripts/";
const MINUTO = 60_000;

const GRUPOS = [
  {
    nome: "frontend",
    pertence: caminho => caminho.startsWith("frontend/") || caminho.startsWith(SCRIPTS_DE_TESTE),
    testar(executar) {
      const resultado = executar("node", [`${SCRIPTS_DE_TESTE}testar.mjs`], 3 * MINUTO);
      // O testar.mjs sai com 1 se um teste falhar e com 2 se não conseguir testar (sem navegador, por exemplo).
      return { ...resultado, impedido: resultado.status === 2 };
    }
  },
  {
    nome: "backend",
    pertence: caminho => caminho.startsWith("backend/") || caminho === "Dockerfile",
    testar(executar) {
      const docker = executar("docker", ["version", "--format", "{{.Server.Version}}"], MINUTO / 2);
      if (docker.status !== 0) return { impedido: true, saida: "O Docker não está disponível." };
      return executar("docker", ["build", "--target", "testes", "--progress", "plain", "."], 5 * MINUTO);
    }
  }
];

export function criarExecutor(raiz) {
  return (comando, argumentos, timeout) => {
    const { status, stdout, stderr, error } = spawnSync(comando, argumentos, {
      cwd: raiz, encoding: "utf8", timeout, maxBuffer: 50 * 1024 * 1024, windowsHide: true
    });
    const saida = [stdout, stderr, error?.message].filter(Boolean).join("\n").slice(-6000);
    // Sem status, o programa não abriu ou passou do tempo.
    return { status, saida, impedido: status === null };
  };
}

function git(raiz, ...argumentos) {
  const { status, stdout, stderr, error } = spawnSync("git", argumentos, { cwd: raiz, encoding: "utf8", windowsHide: true });
  if (status !== 0) throw new Error(`git ${argumentos[0]}: ${error?.message ?? stderr}`);
  return stdout;
}

// Os caminhos são relativos à raiz do repositório. O -z evita aspas em nomes com acentos.
function listarMudancas(raiz) {
  return git(raiz, "status", "--porcelain", "-z", "-uall", "--no-renames")
    .split("\0").filter(Boolean).map(linha => linha.slice(3));
}

function calcularAssinatura(raiz, caminhos) {
  const hash = createHash("sha256").update(git(raiz, "rev-parse", "HEAD"));
  for (const caminho of caminhos) {
    const arquivo = join(raiz, caminho);
    hash.update(`\0${caminho}\0`).update(existsSync(arquivo) ? readFileSync(arquivo) : "excluído");
  }
  return hash.digest("hex");
}

function lerAprovadas(arquivo) {
  try {
    return JSON.parse(readFileSync(arquivo, "utf8")) ?? {};
  } catch {
    return {}; // Primeira vez ou arquivo inválido: testa de novo.
  }
}

// Devolve os textos das falhas e dos avisos. O registro evita repetir testes que já passaram com o mesmo código.
export function verificar({ raiz, registro, executar = criarExecutor(raiz) }) {
  const falhas = [];
  const avisos = [];
  const mudancas = listarMudancas(raiz);
  const aprovadas = lerAprovadas(registro);

  for (const { nome, pertence, testar } of GRUPOS) {
    const caminhos = mudancas.filter(pertence);
    if (!caminhos.length) continue;
    const assinatura = calcularAssinatura(raiz, caminhos);
    if (aprovadas[nome] === assinatura) continue;

    const { status, saida, impedido } = testar(executar);
    if (impedido) {
      avisos.push(`Os testes do ${nome} não puderam ser concluídos:\n${saida}`);
    } else if (status !== 0) {
      falhas.push(`Os testes do ${nome} falharam:\n${saida}`);
    } else {
      aprovadas[nome] = assinatura;
      writeFileSync(registro, JSON.stringify(aprovadas));
    }
  }
  return { falhas, avisos };
}
