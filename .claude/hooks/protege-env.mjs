// Bloqueia o acesso ao .env (onde fica a chave da OpenRouter) e às variações dele, menos o .env.example.
// É uma proteção contra descuidos: um comando que monte o nome do arquivo aos pedaços ainda passa.
import { basename } from "node:path/win32"; // Aceita "/" e "\".

// Nome de arquivo: .env, .ENV, .env.local, .env-antigo, ".env." e .env::$DATA (os dois últimos abrem o .env no Windows).
const NOME_PROTEGIDO = /^\.env(?!\.example$)(?!\w)/i;
// Menção em um comando ou filtro. Não pega process.env nem .envrc.
const MENCAO_PROTEGIDA = /(?<![\w.])\.env(?!\.example(?![\w-]|\.\w))(?!\w)/i;

function acessaEnv({ file_path, path, glob, command }) {
  return [file_path, path].some(caminho => NOME_PROTEGIDO.test(basename(String(caminho ?? ""))))
    || [glob, command].some(texto => MENCAO_PROTEGIDA.test(String(texto ?? "")));
}

function bloquear(motivo) {
  console.error(`Bloqueado: ${motivo}`);
  process.exitCode = 2; // 2 = bloquear
}

let entrada = "";
process.stdin.setEncoding("utf8");
process.stdin.on("data", parte => (entrada += parte));
process.stdin.on("end", () => {
  try {
    const { tool_input: parametros } = JSON.parse(entrada);
    if (acessaEnv(parametros)) {
      bloquear("o .env guarda a chave da API e não pode ser lido nem alterado. Use o .env.example. Se o comando só cita o nome em um texto, como uma mensagem de commit, passe o texto por um arquivo.");
    }
  } catch {
    // Na dúvida, bloqueia: qualquer código diferente de 2 deixaria a ferramenta rodar.
    bloquear("o hook protege-env.mjs não entendeu os dados recebidos.");
  }
});
