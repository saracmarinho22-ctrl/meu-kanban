// Aplica no quadro as ações pedidas pela IA. Cada uma é conferida antes: a IA pode errar,
// e o quadro pode ter mudado enquanto ela respondia.

// Aplica as ações na ordem recebida e relata o resultado. Exclusões não são aplicadas aqui:
// voltam em "exclusoes", para a usuária confirmar.
function aplicarAcoes(acoes) {
  const resultado = { feitas: [], problemas: [], exclusoes: [] };
  // Redesenhar o quadro descartaria um título que estivesse sendo editado.
  if (editorAtivo) finalizarEdicao(editorAtivo, true);

  acoes.forEach(acao => {
    const { feita, problema, exclusao } = aplicarAcao(acao);
    if (feita) resultado.feitas.push(feita);
    if (problema) resultado.problemas.push(problema);
    if (exclusao && !resultado.exclusoes.some(card => card.id === exclusao.id)) resultado.exclusoes.push(exclusao);
  });
  if (resultado.feitas.length) salvarERedesenhar();
  return resultado;
}

function aplicarAcao(acao) {
  if (acao?.tipo === "criar_card") return criarCardPelaIA(acao);
  if (!["mover_card", "editar_card", "excluir_card"].includes(acao?.tipo)) {
    return { problema: "A IA pediu uma ação desconhecida." };
  }

  const encontrado = localizarCard(acao.card_id);
  if (!encontrado) return { problema: "O card pedido não existe mais no quadro." };
  if (acao.tipo === "excluir_card") return { exclusao: { id: encontrado.card.id, titulo: encontrado.card.titulo } };
  return acao.tipo === "mover_card" ? moverCardPelaIA(acao, encontrado) : editarCardPelaIA(acao, encontrado);
}

// A IA deve usar o id, mas às vezes manda o título. Ele só vale se não houver dúvida.
function encontrarColunaDaAcao(referencia) {
  const peloTitulo = colunas.filter(coluna => coluna.titulo === referencia);
  return colunas.find(coluna => coluna.id === referencia) ?? (peloTitulo.length === 1 ? peloTitulo[0] : undefined);
}

function criarCardPelaIA(acao) {
  const coluna = acao.coluna == null ? colunas[0] : encontrarColunaDaAcao(acao.coluna);
  if (!coluna) return { problema: `Não criei o card “${acao.titulo ?? ""}”: a coluna não existe.` };
  const { campos, problema } = lerCamposDaAcao({ ...acao, titulo: acao.titulo ?? "" }, []);
  if (problema) return { problema: `Não criei o card “${acao.titulo ?? ""}”: ${problema}.` };

  const card = { id: gerarId(), titulo: "", descricao: "", prioridade: "media", entrega: "", checklist: [], ...campos };
  cards[coluna.id].push(card);
  // Um filtro ativo esconderia o card recém-criado.
  if (!correspondeAoFiltro(card)) {
    buscaCards.value = "";
    filtroPrioridade.value = "todas";
  }
  return { feita: `Criado: “${card.titulo}”, em ${coluna.titulo}` };
}

function moverCardPelaIA(acao, { card, status, indice }) {
  const coluna = encontrarColunaDaAcao(acao.coluna);
  if (!coluna) return { problema: `Não movi “${card.titulo}”: a coluna não existe.` };
  if (coluna.id === status) return { problema: `“${card.titulo}” já estava em ${coluna.titulo}.` };
  cards[status].splice(indice, 1);
  cards[coluna.id].push(card);
  return { feita: `Movido: “${card.titulo}”, para ${coluna.titulo}` };
}

function editarCardPelaIA(acao, { card }) {
  // Salvar o modal sobrescreveria a mudança com o rascunho anterior a ela.
  if (card.id === cardModalId) {
    return { problema: `Não editei “${card.titulo}”: ele está aberto para edição. Feche-o e peça de novo.` };
  }
  const { campos, problema } = lerCamposDaAcao(acao, card.checklist);
  if (problema) return { problema: `Não editei “${card.titulo}”: ${problema}.` };
  if (Object.keys(campos).length === 0) return { problema: `Não editei “${card.titulo}”: a IA não disse o que mudar.` };
  Object.assign(card, campos);
  return { feita: `Editado: “${card.titulo}”` };
}

// Lê os campos preenchidos da ação. Um campo nulo significa "não mudar"; texto vazio limpa
// a descrição ou a data.
function lerCamposDaAcao({ titulo, descricao, prioridade, entrega, checklist }, checklistAtual) {
  const campos = {};
  if (titulo != null) {
    if (typeof titulo !== "string" || !titulo.trim()) return { problema: "faltou o título" };
    campos.titulo = titulo.trim();
  }
  if (descricao != null) {
    if (typeof descricao !== "string") return { problema: "a descrição é inválida" };
    campos.descricao = descricao;
  }
  if (prioridade != null) {
    if (!prioridades.includes(prioridade)) return { problema: "a prioridade é inválida" };
    campos.prioridade = prioridade;
  }
  if (entrega != null) {
    if (entrega !== "" && !dataValida(entrega)) return { problema: "a data de entrega é inválida" };
    campos.entrega = entrega;
  }
  if (checklist != null) {
    if (!Array.isArray(checklist)) return { problema: "o checklist é inválido" };
    // Uma subtarefa que já existia mantém o seu id.
    const restantes = [...checklistAtual];
    campos.checklist = checklist.map(item => {
      const texto = typeof item?.texto === "string" ? item.texto.trim() : "";
      const indice = restantes.findIndex(atual => atual.texto === texto);
      const id = indice === -1 ? gerarId() : restantes.splice(indice, 1)[0].id;
      return { id, texto, feito: item?.feito };
    });
    if (!campos.checklist.every(itemChecklistValido)) return { problema: "o checklist é inválido" };
  }
  return { campos };
}

// Exclui os cards já confirmados pela usuária e devolve quantos ainda existiam.
function excluirCardsConfirmados(ids) {
  if (editorAtivo) finalizarEdicao(editorAtivo, true);
  const encontrados = ids.filter(id => {
    const encontrado = localizarCard(id);
    if (encontrado) cards[encontrado.status].splice(encontrado.indice, 1);
    return encontrado;
  });
  if (encontrados.length) salvarERedesenhar();
  return encontrados.length;
}

function salvarERedesenhar() {
  const idFocado = document.activeElement?.closest(".card")?.dataset.cardId;
  salvar();
  renderizar();
  if (idFocado) buscarElementoCard(idFocado)?.focus();
}
