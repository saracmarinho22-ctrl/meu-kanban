// Renderização do quadro.
// Redesenha o quadro inteiro. Para mudanças em um único card, prefira atualizar só o elemento.
function renderizar() {
  // Remover o editor do DOM dispara blur; sem isto, uma edição descartada seria salva.
  editorAtivo = null;
  quadro.replaceChildren();
  colunas.forEach(coluna => {
    const elementoColuna = document.createElement("section");
    elementoColuna.className = "coluna";
    elementoColuna.dataset.status = coluna.id;
    elementoColuna.setAttribute("aria-labelledby", `titulo-coluna-${coluna.id}`);

    const cabecalho = document.createElement("header");
    cabecalho.className = "cabecalho-coluna";

    const titulo = document.createElement("h2");
    titulo.id = `titulo-coluna-${coluna.id}`;
    titulo.textContent = coluna.titulo;

    const contador = document.createElement("span");
    contador.className = "contador";
    cabecalho.append(titulo);
    if (colunaConcluida(coluna)) {
      // Total de cards concluídos: não muda com a busca nem com o filtro.
      const concluidos = document.createElement("span");
      concluidos.className = "contador-concluidos";
      cabecalho.append(concluidos);
    }
    cabecalho.append(
      contador,
      criarBotaoColuna("renomear-coluna", "✎", `Renomear coluna: ${coluna.titulo}`),
      criarBotaoColuna("excluir-coluna", "×", `Excluir coluna: ${coluna.titulo}`)
    );

    const lista = document.createElement("div");
    lista.className = "lista-cards";
    lista.append(...cards[coluna.id].map(card => criarElementoCard(card, coluna)));

    const botaoAdicionar = document.createElement("button");
    botaoAdicionar.className = "adicionar-card";
    botaoAdicionar.type = "button";
    botaoAdicionar.textContent = "+ Adicionar card";

    elementoColuna.append(cabecalho, lista, botaoAdicionar);
    quadro.append(elementoColuna);
  });

  const botaoNovaColuna = document.createElement("button");
  botaoNovaColuna.className = "nova-coluna";
  botaoNovaColuna.type = "button";
  botaoNovaColuna.textContent = "+ Nova coluna";
  quadro.append(botaoNovaColuna);
  aplicarFiltros();
}

function criarBotaoColuna(classe, simbolo, rotulo) {
  const botao = document.createElement("button");
  botao.className = `acao-coluna ${classe}`;
  botao.type = "button";
  botao.title = rotulo;
  botao.setAttribute("aria-label", rotulo);
  botao.textContent = simbolo;
  return botao;
}

// Mostra ou oculta os cards já desenhados e atualiza os contadores.
function aplicarFiltros() {
  quadro.querySelectorAll(".coluna").forEach(elementoColuna => {
    // renderizar() garante a mesma ordem nos dados e no DOM.
    const elementosCards = elementoColuna.querySelectorAll(".card");
    let visiveis = 0;
    cards[elementoColuna.dataset.status].forEach((card, indice) => {
      const visivel = correspondeAoFiltro(card);
      elementosCards[indice].hidden = !visivel;
      if (visivel) visiveis += 1;
    });
    elementoColuna.querySelector(".contador").textContent = String(visiveis);
    const concluidos = elementoColuna.querySelector(".contador-concluidos");
    if (concluidos) {
      const total = cards[elementoColuna.dataset.status].length;
      concluidos.textContent = `✓ ${total}`;
      concluidos.title = `${total} ${total === 1 ? "card concluído" : "cards concluídos"}`;
      concluidos.setAttribute("aria-label", concluidos.title);
    }
  });
}

function correspondeAoFiltro(card) {
  const termo = buscaCards.value.trim().toLocaleLowerCase("pt-BR");
  const subtarefas = card.checklist.map(item => item.texto).join(" ");
  const texto = `${card.titulo} ${card.descricao} ${subtarefas}`.toLocaleLowerCase("pt-BR");
  const prioridadeFiltro = filtroPrioridade.value;
  return texto.includes(termo) &&
    (prioridadeFiltro === "todas" || card.prioridade === prioridadeFiltro);
}

function limparFiltros() {
  buscaCards.value = "";
  filtroPrioridade.value = "todas";
  aplicarFiltros();
}

function buscarElementoCard(id) {
  return [...quadro.querySelectorAll(".card")].find(elemento => elemento.dataset.cardId === id);
}

// Cria a marcação de um card, incluindo prioridade e controle de exclusão.
function criarElementoCard(card, coluna) {
  const elemento = document.createElement("article");
  elemento.className = "card";
  elemento.draggable = true;
  elemento.tabIndex = 0;
  elemento.dataset.cardId = card.id;

  const titulo = document.createElement("span");
  titulo.className = "titulo-card";

  const conteudo = document.createElement("div");
  conteudo.className = "conteudo-card";
  conteudo.append(titulo);
  if (card.descricao) {
    const iconeDescricao = document.createElement("span");
    iconeDescricao.className = "icone-descricao";
    iconeDescricao.setAttribute("role", "img");
    iconeDescricao.setAttribute("aria-label", "Este card tem uma descrição");
    iconeDescricao.textContent = "≡";
    conteudo.append(iconeDescricao);
  }
  if (card.checklist.length) conteudo.append(criarProgressoChecklist(card.checklist));

  const prioridade = document.createElement("select");
  prioridade.draggable = false;
  [
    { valor: "baixa", rotulo: "Baixa" },
    { valor: "media", rotulo: "Média" },
    { valor: "alta", rotulo: "Alta" }
  ].forEach(opcao => {
    const item = document.createElement("option");
    item.value = opcao.valor;
    item.textContent = opcao.rotulo;
    prioridade.append(item);
  });
  prioridade.value = card.prioridade;

  const excluir = document.createElement("button");
  excluir.className = "excluir-card";
  excluir.type = "button";
  excluir.draggable = false;
  excluir.textContent = "×";

  const controles = document.createElement("div");
  controles.className = "controles-card";
  controles.append(prioridade, excluir);
  elemento.append(conteudo, controles);
  mostrarPrioridade(elemento, prioridade, card.prioridade);
  mostrarTitulo(elemento, card.titulo);
  mostrarEntrega(elemento, card.entrega, colunaConcluida(coluna));
  return elemento;
}

// Mostra quantas subtarefas do checklist estão concluídas, como “☑ 2/5”.
function criarProgressoChecklist(checklist) {
  const concluidas = checklist.filter(item => item.feito).length;
  const elemento = document.createElement("div");
  elemento.className = "checklist-card";
  if (concluidas === checklist.length) elemento.classList.add("checklist-completo");
  elemento.title = `Checklist: ${concluidas} de ${checklist.length} concluídas`;
  const visivel = document.createElement("span");
  visivel.setAttribute("aria-hidden", "true");
  visivel.textContent = `☑ ${concluidas}/${checklist.length}`;
  elemento.append(visivel, criarTextoLeitor(elemento.title));
  return elemento;
}

// O id identifica a coluna padrão mesmo renomeada; o título, uma coluna “Feito” recriada.
function colunaConcluida(coluna) {
  return coluna.id === "feito" || coluna.titulo.toLocaleLowerCase("pt-BR") === "feito";
}

// Mostra a data em dd/mm, com aviso se estiver atrasada ou vencer hoje.
function mostrarEntrega(elementoCard, entrega, concluido) {
  elementoCard.querySelector(".entrega-card")?.remove();
  if (!entrega) return;

  const hoje = dataDeHoje();
  const [ano, mes, dia] = entrega.split("-");
  let situacao = "";
  if (!concluido && entrega < hoje) situacao = "atrasada";
  if (!concluido && entrega === hoje) situacao = "hoje";
  const aviso = { atrasada: " (atrasada)", hoje: " (vence hoje)" }[situacao] ?? "";

  const elemento = document.createElement("div");
  elemento.className = "entrega-card";
  elemento.title = `Entrega: ${dia}/${mes}/${ano}${aviso}`;
  const data = document.createElement("time");
  data.dateTime = entrega;
  data.textContent = `${dia}/${mes}`;
  if (situacao) data.className = `entrega-${situacao}`;
  elemento.append(criarTextoLeitor("Entrega: "), data, criarTextoLeitor(aviso));
  elementoCard.querySelector(".conteudo-card").append(elemento);
}

// Texto lido por leitores de tela, mas invisível na página.
function criarTextoLeitor(texto) {
  const elemento = document.createElement("span");
  elemento.className = "somente-leitor";
  elemento.textContent = texto;
  return elemento;
}

// Atualiza os avisos sem redesenhar o quadro, para não interromper uma edição.
function atualizarEntregas() {
  colunas.forEach(coluna => cards[coluna.id].forEach(card => {
    mostrarEntrega(buscarElementoCard(card.id), card.entrega, colunaConcluida(coluna));
  }));
}

function mostrarPrioridade(elementoCard, seletor, valor) {
  elementoCard.dataset.prioridade = valor;
  seletor.className = `prioridade-card prioridade-${valor}`;
}

function mostrarTitulo(elementoCard, titulo) {
  elementoCard.querySelector(".titulo-card").textContent = titulo;
  elementoCard.querySelector(".prioridade-card").setAttribute("aria-label", `Prioridade do card: ${titulo}`);
  elementoCard.querySelector(".excluir-card").setAttribute("aria-label", `Excluir card: ${titulo}`);
}
