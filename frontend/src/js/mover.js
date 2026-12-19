// Movimentação de cards: arrastar e soltar, e teclado.
let cardArrastado = null;

// Move o card após o drop, sem alterar a árvore durante o arraste nativo.
function soltarCard(evento) {
  const elementoColuna = evento.target.closest(".coluna");
  if (!elementoColuna || !cardArrastado) return;

  evento.preventDefault();
  const encontrado = localizarCard(cardArrastado.dataset.cardId);
  if (!encontrado) return;

  const statusDestino = elementoColuna.dataset.status;
  const cardsDestino = [...elementoColuna.querySelectorAll(".card")]
    .filter(elemento => elemento.dataset.cardId !== cardArrastado.dataset.cardId);
  const proximoCard = cardsDestino.find(elemento => {
    const caixa = elemento.getBoundingClientRect();
    return evento.clientY < caixa.top + caixa.height / 2;
  });
  const indiceDestino = proximoCard ? cardsDestino.indexOf(proximoCard) : cardsDestino.length;

  cards[encontrado.status].splice(encontrado.indice, 1);
  cards[statusDestino].splice(indiceDestino, 0, encontrado.card);
  salvar();
  renderizar();
}

// Move o card com Ctrl + setas: entre colunas ou dentro da mesma coluna.
function moverCardPeloTeclado(id, tecla) {
  const encontrado = localizarCard(id);
  if (!encontrado) return;
  const { card, status, indice } = encontrado;
  const direcao = tecla === "ArrowLeft" || tecla === "ArrowUp" ? -1 : 1;
  let statusDestino = status;
  let indiceDestino = indice + direcao;

  if (tecla === "ArrowLeft" || tecla === "ArrowRight") {
    const colunaDestino = colunas[colunas.findIndex(coluna => coluna.id === status) + direcao];
    if (!colunaDestino) return;
    statusDestino = colunaDestino.id;
    indiceDestino = Math.min(indice, cards[statusDestino].length);
  } else {
    // Pula os cards ocultos pelo filtro, para que cada tecla tenha efeito visível.
    while (cards[status][indiceDestino] && !correspondeAoFiltro(cards[status][indiceDestino])) {
      indiceDestino += direcao;
    }
    if (!cards[status][indiceDestino]) return;
  }

  cards[status].splice(indice, 1);
  cards[statusDestino].splice(indiceDestino, 0, card);
  salvar();
  renderizar();
  buscarElementoCard(id).focus();

  const visiveis = cards[statusDestino].filter(correspondeAoFiltro);
  const { titulo } = colunas.find(coluna => coluna.id === statusDestino);
  anuncio.textContent = `${card.titulo}: coluna ${titulo}, posição ${visiveis.indexOf(card) + 1} de ${visiveis.length}`;
}

quadro.addEventListener("dragstart", evento => {
  // Ao arrastar texto selecionado, o alvo é um nó de texto, que não tem closest().
  const elementoCard = evento.target instanceof Element ? evento.target.closest(".card") : null;
  if (!elementoCard || evento.target.closest(".prioridade-card, .excluir-card, .editor-card")) {
    evento.preventDefault();
    return;
  }

  clearTimeout(temporizadorCliqueCard);
  temporizadorCliqueCard = null;
  cardArrastado = elementoCard;
  elementoCard.classList.add("arrastando");
  evento.dataTransfer.effectAllowed = "move";
  evento.dataTransfer.setData("text/plain", elementoCard.dataset.cardId);
});

function limparDestaque() {
  quadro.querySelectorAll(".destino-ativo").forEach(item => item.classList.remove("destino-ativo"));
}

function destacarColunaDeDestino(evento) {
  if (!cardArrastado) return;
  const alvo = evento.target instanceof Element ? evento.target : evento.target.parentElement;
  const coluna = alvo?.closest(".coluna");
  if (!coluna) {
    limparDestaque();
    return;
  }

  evento.preventDefault();
  evento.dataTransfer.dropEffect = "move";
  if (coluna.classList.contains("destino-ativo")) return;
  limparDestaque();
  coluna.classList.add("destino-ativo");
}

quadro.addEventListener("dragenter", destacarColunaDeDestino);
quadro.addEventListener("dragover", destacarColunaDeDestino);
quadro.addEventListener("dragleave", evento => {
  if (!quadro.contains(evento.relatedTarget)) limparDestaque();
});

quadro.addEventListener("drop", evento => {
  soltarCard(evento);
  cardArrastado = null;
  limparDestaque();
});

quadro.addEventListener("dragend", () => {
  cardArrastado?.classList.remove("arrastando");
  cardArrastado = null;
  limparDestaque();
});
