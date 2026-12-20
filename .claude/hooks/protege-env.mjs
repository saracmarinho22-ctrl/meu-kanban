// Bloqueia leitura/edição do .env (onde fica a chave da OpenRouter)
let entrada = "";
process.stdin.on("data", (c) => (entrada += c));
process.stdin.on("end", () => {
  const dados = JSON.parse(entrada || "{}");
  const caminho = String(dados.tool_input?.file_path ?? "").replaceAll("\\", "/");
  if (/(^|\/)\.env$/.test(caminho)) {
    console.error("Bloqueado: o .env guarda a chave da API e não pode ser lido nem alterado. Use o .env.example.");
    process.exit(2); // 2 = bloquear
  }
  process.exit(0);
});