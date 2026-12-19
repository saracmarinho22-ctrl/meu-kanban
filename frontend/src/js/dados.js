// Persistência e validação dos dados.
// Cria o quadro inicial com as três colunas padrão.
function criarQuadroInicial() {
  const colunasIniciais = colunasPadrao.map(coluna => ({ ...coluna }));
  return {
    colunas: colunasIniciais,
    cards: Object.fromEntries(colunasIniciais.map(coluna => [coluna.id, []]))
  };
}

// Lê o quadro salvo, incluindo uma migração dos cards da versão anterior.
function carregar() {
  let dadosSalvos = null;
  try {
    dadosSalvos = localStorage.getItem(chaveArmazenamento);
    if (!dadosSalvos) return criarQuadroInicial();

    const dados = JSON.parse(dadosSalvos);
    const formatoAntigo = dados && typeof dados === "object" && !Array.isArray(dados) && !Array.isArray(dados.colunas);
    return normalizarQuadro(formatoAntigo ? { colunas: colunasPadrao, cards: dados } : dados);
  } catch (erro) {
    console.error("Não foi possível carregar o quadro Kanban:", erro);
    const temBackup = guardarBackup(dadosSalvos);
    alert("Não foi possível carregar os dados salvos. Um quadro novo será exibido." +
      (temBackup ? ` Os dados originais foram guardados no navegador com a chave “${chaveBackup}”.` : ""));
    return criarQuadroInicial();
  }
}

// Preserva dados ilegíveis, que seriam sobrescritos no próximo salvamento.
function guardarBackup(dadosSalvos) {
  if (!dadosSalvos) return false;
  try {
    localStorage.setItem(chaveBackup, dadosSalvos);
    return true;
  } catch (erro) {
    console.warn("Não foi possível guardar o backup dos dados:", erro);
    return false;
  }
}

// Salva as colunas e os cards no armazenamento local do navegador.
function salvar() {
  try {
    localStorage.setItem(chaveArmazenamento, JSON.stringify({ colunas, cards }));
  } catch (erro) {
    console.error("Não foi possível salvar o quadro Kanban:", erro);
    alert("Não foi possível salvar as alterações neste navegador.");
  }
}

// Valida e normaliza um quadro. Problemas estruturais sempre geram erro.
// No modo estrito (importação), campos inválidos também geram erro; fora dele, são corrigidos.
function normalizarQuadro(dados, { estrito = false } = {}) {
  if (!dados || !Array.isArray(dados.colunas) ||
      !dados.cards || typeof dados.cards !== "object" || Array.isArray(dados.cards)) {
    throw new Error("Os dados precisam conter colunas e cards em formato válido.");
  }

  const idsColunas = dados.colunas.map(coluna => coluna?.id);
  if (dados.colunas.length === 0 ||
      !dados.colunas.every(colunaValida) ||
      new Set(idsColunas).size !== idsColunas.length) {
    throw new Error("As colunas são inválidas.");
  }

  const idsCards = new Set();
  return {
    colunas: dados.colunas.map(coluna => ({ id: coluna.id, titulo: coluna.titulo.trim() })),
    cards: Object.fromEntries(dados.colunas.map(coluna => {
      const lista = dados.cards[coluna.id];
      if (!Array.isArray(lista)) throw new Error(`Os cards da coluna “${coluna.titulo}” são inválidos.`);
      return [coluna.id, lista.map(card => normalizarCard(card, coluna, idsCards, estrito))];
    }))
  };
}

function colunaValida(coluna) {
  return Boolean(coluna) &&
    typeof coluna.id === "string" &&
    /^[a-zA-Z0-9_-]+$/.test(coluna.id) &&
    coluna.id !== "__proto__" &&
    typeof coluna.titulo === "string" &&
    coluna.titulo.trim().length > 0;
}

function normalizarCard(card, coluna, idsCards, estrito) {
  const estruturaValida = card && typeof card.id === "string" && typeof card.titulo === "string";
  const camposValidos = estruturaValida &&
    card.titulo.trim().length > 0 &&
    (card.descricao === undefined || typeof card.descricao === "string") &&
    (card.prioridade === undefined || prioridades.includes(card.prioridade)) &&
    (card.entrega === undefined || card.entrega === "" || dataValida(card.entrega)) &&
    (card.checklist === undefined || (Array.isArray(card.checklist) && card.checklist.every(itemChecklistValido)));
  if (!estruturaValida || (estrito && !camposValidos)) {
    throw new Error(`Os cards da coluna “${coluna.titulo}” são inválidos.`);
  }

  const idRepetido = idsCards.has(card.id);
  if (idRepetido && estrito) throw new Error("Há IDs de cards repetidos.");
  const id = idRepetido ? gerarId() : card.id;
  idsCards.add(id);

  return {
    ...card,
    id,
    titulo: card.titulo.trim() || tituloPadrao,
    descricao: typeof card.descricao === "string" ? card.descricao : "",
    prioridade: prioridades.includes(card.prioridade) ? card.prioridade : "media",
    entrega: dataValida(card.entrega) ? card.entrega : "",
    checklist: Array.isArray(card.checklist)
      ? card.checklist.filter(itemChecklistValido).map(item => ({ id: item.id, texto: item.texto.trim(), feito: item.feito }))
      : []
  };
}

function itemChecklistValido(item) {
  return Boolean(item) &&
    typeof item.id === "string" &&
    typeof item.texto === "string" &&
    item.texto.trim().length > 0 &&
    typeof item.feito === "boolean";
}

// Confere se o texto é uma data real no formato AAAA-MM-DD.
function dataValida(texto) {
  if (typeof texto !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(texto)) return false;
  const data = new Date(`${texto}T00:00:00Z`);
  return !Number.isNaN(data.getTime()) && data.toISOString().startsWith(texto);
}

// Dia atual em AAAA-MM-DD, no fuso do usuário (toISOString usaria o dia em UTC).
function dataDeHoje() {
  const agora = new Date();
  const mes = String(agora.getMonth() + 1).padStart(2, "0");
  const dia = String(agora.getDate()).padStart(2, "0");
  return `${agora.getFullYear()}-${mes}-${dia}`;
}

// Gera um identificador único para cards e colunas.
function gerarId() {
  return globalThis.crypto?.randomUUID
    ? globalThis.crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

// Localiza um card nos dados do quadro pelo seu identificador.
function localizarCard(id) {
  for (const coluna of colunas) {
    const indice = cards[coluna.id].findIndex(card => card.id === id);
    if (indice !== -1) return { card: cards[coluna.id][indice], status: coluna.id, indice };
  }
  return null;
}

// Estado atual do quadro.
let { colunas, cards } = carregar();
