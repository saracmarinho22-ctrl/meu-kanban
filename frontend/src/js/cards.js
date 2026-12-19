// Criação, exclusão e edição de cards.
let editorAtivo = null;
let exclusaoPendente = null;

// Adiciona um novo card ao final da coluna escolhida.
function criarCard(status) {
  const novoCard = {
    id: gerarId(),
    titulo: tituloPadrao,
    descricao: "",
    prioridade: "media",
    entrega: "",
    checklist: []
  };
  cards[status].push(novoCard);
  salvar();
  renderizar();
  // Um filtro ativo esconderia o card recém-criado.
  if (!correspondeAoFiltro(novoCard)) limparFiltros();
}

function concluirExclusaoPendente() {
  if (exclusaoPendente?.temporizador) clearTimeout(exclusaoPendente.temporizador);
  exclusaoPendente = null;
  toastExclusao.hidden = true;
}

function desfazerExclusao() {
  if (!exclusaoPendente) return;
  const { card, status, indice } = exclusaoPendente;
  concluirExclusaoPendente();
  cards[status].splice(indice, 0, card);
  salvar();
  renderizar();
}

// Inicia a edição do título com duplo clique.
function iniciarEdicao(elementoCard) {
  const encontrado = localizarCard(elementoCard.dataset.cardId);
  if (!encontrado) return;

  const editor = document.createElement("input");
  editor.className = "editor-card";
  editor.type = "text";
  editor.value = encontrado.card.titulo;
  editor.setAttribute("aria-label", "Editar título do card");
  elementoCard.draggable = false;
  elementoCard.querySelector(".titulo-card").replaceWith(editor);
  editorAtivo = editor;
  editor.addEventListener("blur", () => finalizarEdicao(editor, true));
  editor.focus();
  editor.select();
}

// Troca o editor pelo título sem redesenhar o quadro: o blur acontece antes do click,
// e redesenhar aqui removeria o botão que o usuário está clicando.
function finalizarEdicao(editor, salvarAlteracao) {
  if (editor !== editorAtivo) return;
  editorAtivo = null;

  const elementoCard = editor.closest(".card");
  const encontrado = localizarCard(elementoCard.dataset.cardId);
  if (!encontrado) return;
  if (salvarAlteracao) {
    encontrado.card.titulo = editor.value.trim() || tituloPadrao;
    salvar();
  }

  const titulo = document.createElement("span");
  titulo.className = "titulo-card";
  editor.replaceWith(titulo);
  elementoCard.draggable = true;
  mostrarTitulo(elementoCard, encontrado.card.titulo);
  aplicarFiltros();
}
