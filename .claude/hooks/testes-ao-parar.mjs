import { execSync, spawnSync } from "node:child_process";

let entrada = "";
process.stdin.on("data", (c) => (entrada += c));
process.stdin.on("end", () => {
  const dados = JSON.parse(entrada || "{}");
  if (dados.stop_hook_active) process.exit(0); // evita loop infinito

  const mudancas = execSync("git status --porcelain", { encoding: "utf8" });
  if (!mudancas.includes("frontend/")) process.exit(0); // nada no front, não testa

  const r = spawnSync("node", [".claude/skills/kanban-padroes/scripts/testar.mjs"], { encoding: "utf8" });
  if (r.status !== 0) {
    console.error("Os testes do kanban falharam. Corrija antes de terminar:\n" + r.stdout + r.stderr);
    process.exit(2); // 2 = Claude continua trabalhando
  }
  process.exit(0);
});