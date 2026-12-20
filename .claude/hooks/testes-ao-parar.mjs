// Quando o Claude termina, testa o que mudou no frontend e no backend e ainda não foi commitado.
import { createHash } from "node:crypto";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { verificar } from "./lib/verificar.mjs";

// A raiz vem do lugar deste arquivo, e não da pasta atual.
const raiz = fileURLToPath(new URL("../../", import.meta.url));
const registro = join(tmpdir(), `kanban-testes-${createHash("sha256").update(raiz).digest("hex").slice(0, 12)}.json`);

// Mostra o aviso à usuária sem impedir o fim.
function avisar(texto) {
  console.log(JSON.stringify({ systemMessage: texto }));
}

let entrada = "";
process.stdin.setEncoding("utf8");
process.stdin.on("data", parte => (entrada += parte));
process.stdin.on("end", () => {
  try {
    if (JSON.parse(entrada).stop_hook_active) return; // Evita laço infinito.
    const { falhas, avisos } = verificar({ raiz, registro });
    if (falhas.length) {
      console.error(["Corrija antes de terminar.", ...falhas, ...avisos].join("\n\n"));
      process.exitCode = 2; // 2 = o Claude continua trabalhando
    } else if (avisos.length) {
      avisar(avisos.join("\n\n"));
    }
  } catch (erro) {
    avisar(`O hook testes-ao-parar.mjs não conseguiu verificar as mudanças: ${erro.message}`);
  }
});
