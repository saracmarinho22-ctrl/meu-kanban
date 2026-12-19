// Modal de edição do card.
const modalCard = document.querySelector("#modal-card");
const formularioModal = document.querySelector("#formulario-modal");
const tituloModal = document.querySelector("#titulo-modal");
const descricaoModal = document.querySelector("#descricao-modal");
const entregaModal = document.querySelector("#entrega-modal");
const listaChecklist = document.querySelector("#lista-checklist");
const novoItemChecklist = document.querySelector("#novo-item-checklist");
const progressoChecklistModal = document.querySelector("#progresso-checklist-modal");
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
  // A lista do modal é um rascunho: só vai para os dados ao salvar.
  listaChecklist.replaceChildren(...encontrado.card.checklist.map(criarItemChecklistModal));
  novoItemChecklist.value = "";
  atualizarProgressoChecklistModal();
  modalCard.showModal();
  tituloModal.focus();
}

function criarItemChecklistModal(item) {
  const elemento = document.createElement("li");
  elemento.className = "item-checklist";
  elemento.dataset.itemId = item.id;

  const marcador = document.createElement("input");
  marcador.type = "checkbox";
  marcador.className = "marcar-item-checklist";
  marcador.checked = item.feito;

  const texto = document.createElement("input");
  texto.type = "text";
  texto.className = "texto-item-checklist";
  texto.value = item.texto;
  texto.setAttribute("aria-label", "Texto da subtarefa");

  const remover = document.createElement("button");
  remover.type = "button";
  remover.className = "remover-item-checklist";
  remover.textContent = "×";

  elemento.append(marcador, texto, remover);
  rotularItemChecklistModal(elemento);
  return elemento;
}

function rotularItemChecklistModal(elemento) {
  const texto = elemento.querySelector(".texto-item-checklist").value.trim();
  elemento.querySelector(".marcar-item-checklist").setAttribute("aria-label", `Concluída: ${texto}`);
  elemento.querySelector(".remover-item-checklist").setAttribute("aria-label", `Remover subtarefa: ${texto}`);
}

// Itens com o texto apagado são descartados ao salvar.
function lerChecklistModal() {
  return [...listaChecklist.querySelectorAll(".item-checklist")]
    .map(elemento => ({
      id: elemento.dataset.itemId,
      texto: elemento.querySelector(".texto-item-checklist").value.trim(),
      feito: elemento.querySelector(".marcar-item-checklist").checked
    }))
    .filter(item => item.texto);
}

function atualizarProgressoChecklistModal() {
  const itens = lerChecklistModal();
  progressoChecklistModal.textContent = itens.length
    ? `(${itens.filter(item => item.feito).length}/${itens.length})`
    : "";
}

function adicionarItemChecklistModal() {
  const texto = novoItemChecklist.value.trim();
  if (!texto) return;
  listaChecklist.append(criarItemChecklistModal({ id: gerarId(), texto, feito: false }));
  novoItemChecklist.value = "";
  novoItemChecklist.focus();
  atualizarProgressoChecklistModal();
}

document.querySelector("#adicionar-item-checklist").addEventListener("click", adicionarItemChecklistModal);

// Enter no campo de nova subtarefa adiciona o item em vez de salvar o card.
novoItemChecklist.addEventListener("keydown", evento => {
  if (evento.key !== "Enter" || evento.isComposing) return;
  evento.preventDefault();
  adicionarItemChecklistModal();
});

listaChecklist.addEventListener("click", evento => {
  const remover = evento.target.closest(".remover-item-checklist");
  if (!remover) return;
  const elemento = remover.closest(".item-checklist");
  // Mantém o foco dentro da lista, no item seguinte ou anterior, ou no campo de novo item.
  const proximo = elemento.nextElementSibling ?? elemento.previousElementSibling;
  elemento.remove();
  (proximo?.querySelector(".texto-item-checklist") ?? novoItemChecklist).focus();
  atualizarProgressoChecklistModal();
});

listaChecklist.addEventListener("input", evento => {
  const elemento = evento.target.closest(".item-checklist");
  if (evento.target.matches(".texto-item-checklist")) rotularItemChecklistModal(elemento);
  atualizarProgressoChecklistModal();
});

listaChecklist.addEventListener("change", atualizarProgressoChecklistModal);

formularioModal.addEventListener("submit", evento => {
  evento.preventDefault();
  const encontrado = localizarCard(cardModalId);
  modalCard.close();
  if (!encontrado) return;

  encontrado.card.titulo = tituloModal.value.trim() || tituloPadrao;
  encontrado.card.descricao = descricaoModal.value;
  encontrado.card.entrega = entregaModal.value;
  encontrado.card.checklist = lerChecklistModal();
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
