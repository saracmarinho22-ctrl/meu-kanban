// Criação, edição e exclusão de colunas.

// Solicita um nome e adiciona uma coluna vazia ao quadro.
function criarColuna() {
  const titulo = prompt("Qual será o nome da nova coluna?")?.trim();
  if (titulo === undefined) return;
  if (!titulo) {
    alert("Digite um nome para a nova coluna.");
    return;
  }

  const id = gerarId();
  colunas.push({ id, titulo });
  cards[id] = [];
  salvar();
  renderizar();
}

function renomearColuna(id) {
  const coluna = colunas.find(item => item.id === id);
  if (!coluna) return;
  const titulo = prompt("Qual será o novo nome da coluna?", coluna.titulo)?.trim();
  if (titulo === undefined) return;
  if (!titulo) {
    alert("Digite um nome para a coluna.");
    return;
  }

  coluna.titulo = titulo;
  salvar();
  renderizar();
  quadro.querySelector(`[data-status="${id}"] .renomear-coluna`).focus();
}

// Exclui a coluna e seus cards. O quadro sempre mantém pelo menos uma coluna.
function excluirColuna(id) {
  const indice = colunas.findIndex(item => item.id === id);
  if (indice === -1) return;
  if (colunas.length === 1) {
    alert("O quadro precisa ter pelo menos uma coluna.");
    return;
  }

  const { titulo } = colunas[indice];
  const quantidade = cards[id].length;
  const aviso = quantidade > 0 ? ` Todos os cards dela serão excluídos (total: ${quantidade}).` : "";
  if (!confirm(`Excluir a coluna “${titulo}”?${aviso} Esta ação não pode ser desfeita.`)) return;

  // Não há mais para onde restaurar um card excluído desta coluna.
  if (exclusaoPendente?.status === id) concluirExclusaoPendente();
  colunas.splice(indice, 1);
  delete cards[id];
  salvar();
  renderizar();
  const vizinha = colunas[Math.min(indice, colunas.length - 1)];
  quadro.querySelector(`[data-status="${vizinha.id}"] .excluir-coluna`).focus();
}
