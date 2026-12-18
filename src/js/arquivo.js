// Exportação e importação do quadro em JSON.
const entradaImportacao = document.querySelector("#arquivo-importacao");

document.querySelector("#exportar-quadro").addEventListener("click", () => {
  const conteudo = JSON.stringify({ colunas, cards }, null, 2);
  const url = URL.createObjectURL(new Blob([conteudo], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "kanban.json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});

document.querySelector("#importar-quadro").addEventListener("click", () => entradaImportacao.click());
entradaImportacao.addEventListener("change", async () => {
  const arquivo = entradaImportacao.files?.[0];
  if (!arquivo) return;
  try {
    const quadroImportado = normalizarQuadro(JSON.parse(await arquivo.text()), { estrito: true });
    if (!confirm("Importar este arquivo substituirá todas as colunas e cards atuais. Deseja continuar?")) return;
    concluirExclusaoPendente();
    colunas = quadroImportado.colunas;
    cards = quadroImportado.cards;
    salvar();
    renderizar();
  } catch (erro) {
    console.error("Falha ao importar o quadro:", erro);
    alert(`Não foi possível importar o arquivo. ${erro instanceof SyntaxError ? "O JSON está malformado." : erro.message}`);
  } finally {
    entradaImportacao.value = "";
  }
});
