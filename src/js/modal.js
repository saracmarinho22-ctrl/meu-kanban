// Modal de edição do card.
const modalCard = document.querySelector("#modal-card");
const formularioModal = document.querySelector("#formulario-modal");
const tituloModal = document.querySelector("#titulo-modal");
const descricaoModal = document.querySelector("#descricao-modal");
const entregaModal = document.querySelector("#entrega-modal");
let cardModalId = null;
let pressionouForaDoModal = false;

// Abre o modal com os dados atuais do card.
function abrirModalCard(id) {
  const encontrado = localizarCard(id);
  if (!encontrado) return;

  cardModalId = id;
  tituloModal.value = encontrado.card.titulo;
  descricaoModal.value = encontrado.card.descricao;
  entregaModal.value = encontrado.card.entrega;
  modalCard.showModal();
  tituloModal.focus();
}

formularioModal.addEventListener("submit", evento => {
  evento.preventDefault();
  const encontrado = localizarCard(cardModalId);
  modalCard.close();
  if (!encontrado) return;

  encontrado.card.titulo = tituloModal.value.trim() || tituloPadrao;
  encontrado.card.descricao = descricaoModal.value;
  encontrado.card.entrega = entregaModal.value;
  salvar();
  renderizar();
  buscarElementoCard(encontrado.card.id)?.focus();
});

document.querySelector("#cancelar-modal").addEventListener("click", () => {
  modalCard.close();
});

// Fecha ao clicar no fundo. O clique precisa começar e terminar fora do modal, para que
// selecionar texto arrastando o mouse para fora não descarte a edição.
modalCard.addEventListener("pointerdown", evento => {
  pressionouForaDoModal = estaForaDoModal(evento);
});

modalCard.addEventListener("click", evento => {
  if (pressionouForaDoModal && estaForaDoModal(evento)) modalCard.close();
  pressionouForaDoModal = false;
});

function estaForaDoModal(evento) {
  if (evento.target !== modalCard) return false;
  const limites = modalCard.getBoundingClientRect();
  return evento.clientX < limites.left ||
    evento.clientX > limites.right ||
    evento.clientY < limites.top ||
    evento.clientY > limites.bottom;
}

modalCard.addEventListener("close", () => {
  cardModalId = null;
});
