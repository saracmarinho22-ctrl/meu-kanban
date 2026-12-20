// Testes dos hooks. Uso: node --test .claude/hooks/testes/hooks.test.mjs
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { criarExecutor, verificar } from "../lib/verificar.mjs";

function rodarHook(nome, entrada) {
  return spawnSync(process.execPath, [fileURLToPath(new URL(`../${nome}`, import.meta.url))], {
    input: typeof entrada === "string" ? entrada : JSON.stringify(entrada), encoding: "utf8", cwd: tmpdir()
  });
}

const protege = parametros => rodarHook("protege-env.mjs", { tool_input: parametros }).status;

test("protege-env bloqueia o .env e suas variações", () => {
  for (const caminho of [
    ".env", "C:\\dev\\kanban\\.env", "/c/dev/kanban/.ENV", "backend/../.env",
    ".env.local", ".env.production", ".env-antigo", ".env.example.bak", ".env.", ".env::$DATA"
  ]) assert.equal(protege({ file_path: caminho }), 2, caminho);
  assert.equal(protege({ path: "C:/dev/kanban/.env", pattern: "KEY" }), 2);
  assert.equal(protege({ glob: ".env*", pattern: "KEY" }), 2);
});

test("protege-env libera os outros arquivos", () => {
  for (const caminho of [".env.example", "C:\\dev\\kanban\\.env.example", ".envrc", "config.env.js", "frontend/index.html"]) {
    assert.equal(protege({ file_path: caminho }), 0, caminho);
  }
  // Procurar pelo texto ".env" no código não lê o arquivo.
  assert.equal(protege({ pattern: "\\.env", path: "backend" }), 0);
});

test("protege-env bloqueia comandos que citam o .env", () => {
  for (const comando of [
    "cat .env", "cat ./.ENV", "type C:\\dev\\kanban\\.env", "grep KEY '.env'", "cat .env*", "cat<.env",
    "cp .env.example .env", "Get-Content .env.local", "docker run --env-file=.env app"
  ]) assert.equal(protege({ command: comando }), 2, comando);
});

test("protege-env libera os outros comandos", () => {
  for (const comando of [
    "cat .env.example", "git add .env.example && git status", "node -e 'console.log(process.env.PATH)'", "cat .envrc", "ls"
  ]) assert.equal(protege({ command: comando }), 0, comando);
});

test("protege-env bloqueia quando a entrada é inválida", () => {
  for (const entrada of ["", "invalido", "null", "{}"]) {
    assert.equal(rodarHook("protege-env.mjs", entrada).status, 2, entrada);
  }
});

// Cria um repositório temporário e um executor falso, que anota os comandos e devolve os status pedidos.
function preparar(t, status = {}) {
  const raiz = mkdtempSync(join(tmpdir(), "kanban-hooks-"));
  t.after(() => rmSync(raiz, { recursive: true, force: true, maxRetries: 5 }));
  const git = (...argumentos) => execFileSync("git", argumentos, { cwd: raiz, stdio: "pipe" });
  const gravar = (caminho, texto = "x") => {
    mkdirSync(dirname(join(raiz, caminho)), { recursive: true });
    writeFileSync(join(raiz, caminho), texto);
  };
  git("init", "-q");
  gravar("frontend/index.html", "original");
  gravar("LEIA.md");
  git("add", ".");
  git("-c", "user.name=Teste", "-c", "user.email=teste@example.com", "-c", "commit.gpgsign=false", "commit", "-qm", "inicial");

  const comandos = [];
  const executar = (comando, argumentos) => {
    const nome = comando === "node" ? "frontend" : argumentos[0];
    comandos.push(nome);
    return { status: status[nome] ?? 0, saida: `saída de ${nome}`, impedido: false };
  };
  const registro = join(raiz, ".git", "registro.json");
  return { raiz, gravar, comandos, status, verificar: () => verificar({ raiz, registro, executar }) };
}

test("testes-ao-parar só testa a parte que mudou", t => {
  const projeto = preparar(t);
  projeto.verificar();
  projeto.gravar("LEIA.md", "outro");
  projeto.gravar("docs/frontend/nota.md");
  projeto.verificar();
  assert.deepEqual(projeto.comandos, []);

  projeto.gravar("frontend/src/ação.js");
  assert.deepEqual(projeto.verificar(), { falhas: [], avisos: [] });
  assert.deepEqual(projeto.comandos, ["frontend"]);

  projeto.gravar("backend/app/main.py");
  projeto.verificar();
  assert.deepEqual(projeto.comandos, ["frontend", "version", "build"]);
});

test("testes-ao-parar não repete testes que passaram com o mesmo código", t => {
  const projeto = preparar(t);
  projeto.gravar("frontend/index.html", "mudança 1");
  projeto.verificar();
  projeto.verificar();
  assert.equal(projeto.comandos.length, 1);
  projeto.gravar("frontend/index.html", "mudança 2");
  projeto.verificar();
  assert.equal(projeto.comandos.length, 2);
  rmSync(join(projeto.raiz, "frontend/index.html"));
  projeto.verificar();
  assert.equal(projeto.comandos.length, 3);
});

test("testes-ao-parar aponta a falha e testa de novo na vez seguinte", t => {
  const projeto = preparar(t, { frontend: 1, build: 1 });
  projeto.gravar("frontend/index.html", "quebrado");
  projeto.gravar("Dockerfile");
  const { falhas, avisos } = projeto.verificar();
  assert.equal(falhas.length, 2);
  assert.match(falhas[0], /frontend falharam:\nsaída de frontend/);
  assert.match(falhas[1], /backend falharam:\nsaída de build/);
  assert.deepEqual(avisos, []);

  projeto.status.frontend = 0;
  assert.equal(projeto.verificar().falhas.length, 1);
});

test("testes-ao-parar só avisa quando falta o navegador ou o Docker", t => {
  const projeto = preparar(t, { frontend: 2, version: 1 });
  projeto.gravar("frontend/index.html", "mudança");
  projeto.gravar("backend/app/main.py");
  const { falhas, avisos } = projeto.verificar();
  assert.deepEqual(falhas, []);
  assert.equal(avisos.length, 2);
  assert.ok(!projeto.comandos.includes("build"));
});

test("o executor trata tempo esgotado e programa ausente como impedimento", () => {
  const executar = criarExecutor(tmpdir());
  assert.equal(executar(process.execPath, ["-e", "setTimeout(() => {}, 20000)"], 300).impedido, true);
  assert.equal(executar("programa-que-nao-existe", [], 1000).impedido, true);
  const falha = executar(process.execPath, ["-e", "console.log('ops'); process.exit(1)"], 10000);
  assert.deepEqual([falha.status, falha.impedido, falha.saida.trim()], [1, false, "ops"]);
});

test("testes-ao-parar não entra em laço e avisa quando a entrada é inválida", () => {
  const repetido = rodarHook("testes-ao-parar.mjs", { stop_hook_active: true });
  assert.deepEqual([repetido.status, repetido.stdout, repetido.stderr], [0, "", ""]);
  const invalido = rodarHook("testes-ao-parar.mjs", "invalido");
  assert.equal(invalido.status, 0);
  assert.match(JSON.parse(invalido.stdout).systemMessage, /não conseguiu verificar/);
});
