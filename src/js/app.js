// Liga os eventos e desenha o quadro. Precisa ser o último script carregado.
let temporizadorCliqueCard = null;
let diaDosAvisos = dataDeHoje();

quadro.addEventListener("click", evento => {
  if (evento.target.closest(".nova-coluna")) {
    criarColuna();
    return;
  }

  const botaoColuna = evento.target.closest(".acao-coluna");
  if (botaoColuna) {
    const { status } = botaoColuna.closest(".coluna").dataset;
    if (botaoColuna.matches(".renomear-coluna")) renomearColuna(status);
    else excluirColuna(status);
    return;
  }

  const botaoAdicionar = evento.target.closest(".adicionar-card");
  if (botaoAdicionar) {
    criarCard(botaoAdicionar.closest(".coluna").dataset.status);
    return;
  }

  const botaoExcluir = evento.target.closest(".excluir-card");
  if (botaoExcluir) {
    const elementoCard = botaoExcluir.closest(".card");
    const encontrado = localizarCard(elementoCard.dataset.cardId);
    if (!encontrado) return;
    concluirExclusaoPendente();
    cards[encontrado.status].splice(encontrado.indice, 1);
    exclusaoPendente = { ...encontrado, temporizador: setTimeout(concluirExclusaoPendente, 5000) };
    salvar();
    toastExclusao.hidden = false;
    renderizar();
    return;
  }

  const elementoCard = evento.target.closest(".card");
  if (!elementoCard || evento.target.closest(".prioridade-card, .excluir-card, .editor-card")) return;

  clearTimeout(temporizadorCliqueCard);
  const idCard = elementoCard.dataset.cardId;
  temporizadorCliqueCard = setTimeout(() => {
    temporizadorCliqueCard = null;
    abrirModalCard(idCard);
  }, 250);
});

quadro.addEventListener("dblclick", evento => {
  const titulo = evento.target.closest(".titulo-card");
  if (!titulo) return;
  clearTimeout(temporizadorCliqueCard);
  temporizadorCliqueCard = null;
  iniciarEdicao(titulo.closest(".card"));
});

quadro.addEventListener("change", evento => {
  if (!evento.target.matches(".prioridade-card")) return;

  const elementoCard = evento.target.closest(".card");
  const encontrado = localizarCard(elementoCard.dataset.cardId);
  if (!encontrado) return;

  encontrado.card.prioridade = evento.target.value;
  salvar();
  mostrarPrioridade(elementoCard, evento.target, encontrado.card.prioridade);
  aplicarFiltros();
});

quadro.addEventListener("keydown", evento => {
  if (evento.target.matches(".card") && evento.key === "Enter") {
    evento.preventDefault();
    abrirModalCard(evento.target.dataset.cardId);
    return;
  }

  const teclasDeMover = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"];
  if (evento.target.matches(".card") && evento.ctrlKey && teclasDeMover.includes(evento.key)) {
    evento.preventDefault();
    moverCardPeloTeclado(evento.target.dataset.cardId, evento.key);
    return;
  }

  if (!evento.target.matches(".editor-card") || !["Enter", "Escape"].includes(evento.key)) return;
  evento.preventDefault();
  const elementoCard = evento.target.closest(".card");
  finalizarEdicao(evento.target, evento.key === "Enter");
  elementoCard.focus();
});

// Acompanha alterações feitas em outra aba, para que uma não sobrescreva a outra.
window.addEventListener("storage", evento => {
  if (evento.key !== chaveArmazenamento || !evento.newValue) return;
  concluirExclusaoPendente();
  ({ colunas, cards } = carregar());
  renderizar();
});

renderizar();

// Se o quadro ficar aberto depois da meia-noite, os avisos de entrega mudam.
function verificarViradaDoDia() {
  if (dataDeHoje() === diaDosAvisos) return;
  diaDosAvisos = dataDeHoje();
  atualizarEntregas();
}
setInterval(verificarViradaDoDia, 60000);

botaoDesfazerExclusao.addEventListener("click", desfazerExclusao);

buscaCards.addEventListener("input", aplicarFiltros);
filtroPrioridade.addEventListener("change", aplicarFiltros);
document.querySelector("#barra-filtros").addEventListener("submit", evento => evento.preventDefault());
document.querySelector("#limpar-filtros").addEventListener("click", () => {
  limparFiltros();
  buscaCards.focus();
});
