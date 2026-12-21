// Testa o Meu Kanban em um Chrome ou Edge sem janela, com um perfil temporário.
// Uso: node testar.mjs [--capturas <pasta>] [--navegador <caminho>] [--app <pasta> | --url <endereço>]
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseArgs } from "node:util";

const { values: opcoes } = parseArgs({
  options: { capturas: { type: "string" }, navegador: { type: "string" }, app: { type: "string" }, url: { type: "string" } }
});
const pastaApp = resolve(opcoes.app ?? fileURLToPath(new URL("../../../../frontend/", import.meta.url)));
const urlApp = opcoes.url ?? pathToFileURL(join(pastaApp, "index.html")).href;
const navegador = opcoes.navegador ?? [
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium"
].find(existsSync);
if (!navegador) {
  console.error("Chrome ou Edge não encontrado. Informe com --navegador <caminho>.");
  process.exit(2);
}

// Conexão com o navegador.
const perfil = mkdtempSync(join(tmpdir(), "kanban-teste-"));
const processo = spawn(navegador, [
  "--headless=new", "--remote-debugging-port=0", `--user-data-dir=${perfil}`,
  "--no-first-run", "--window-size=1300,900", "about:blank"
], { stdio: "ignore" });
const encerrado = new Promise(concluir => processo.once("exit", concluir));
const esperar = ms => new Promise(concluir => setTimeout(concluir, ms));

async function conectar() {
  for (let tentativa = 0; tentativa < 80; tentativa += 1) {
    await esperar(250);
    try {
      const porta = readFileSync(join(perfil, "DevToolsActivePort"), "utf8").split("\n")[0];
      const paginas = await (await fetch(`http://127.0.0.1:${porta}/json`)).json();
      const pagina = paginas.find(item => item.type === "page");
      if (!pagina) continue;
      const conexao = new WebSocket(pagina.webSocketDebuggerUrl);
      await new Promise((concluir, falhar) => {
        conexao.onopen = concluir;
        conexao.onerror = falhar;
      });
      return conexao;
    } catch {
      // O navegador ainda está abrindo.
    }
  }
  throw new Error("O navegador não respondeu.");
}

let conexao;
let ultimoId = 0;
let erros = [];
let dialogos = [];
const respostas = new Map();

function comando(method, params = {}) {
  return new Promise(concluir => {
    ultimoId += 1;
    respostas.set(ultimoId, concluir);
    conexao.send(JSON.stringify({ id: ultimoId, method, params }));
  });
}

function receber({ data }) {
  const mensagem = JSON.parse(data);
  if (mensagem.id) {
    respostas.get(mensagem.id)(mensagem);
    respostas.delete(mensagem.id);
  } else if (mensagem.method === "Runtime.exceptionThrown") {
    const { exceptionDetails } = mensagem.params;
    erros.push((exceptionDetails.exception?.description ?? exceptionDetails.text).split("\n")[0]);
  } else if (mensagem.method === "Page.javascriptDialogOpening") {
    dialogos.push(mensagem.params.message);
    comando("Page.handleJavaScriptDialog", { accept: true, promptText: "Revisão" });
  }
}

// Ações na página.
async function js(expression) {
  const { result } = await comando("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description);
  return result.result.value;
}

const chave = "kanban-simples-cards";
const hoje = () => {
  const data = new Date();
  return [data.getFullYear(), data.getMonth() + 1, data.getDate()].map(parte => String(parte).padStart(2, "0")).join("-");
};
const quadroBase = () => ({
  colunas: [{ id: "a-fazer", titulo: "A fazer" }, { id: "fazendo", titulo: "Fazendo" }, { id: "feito", titulo: "Feito" }],
  cards: {
    "a-fazer": [
      { id: "c1", titulo: "Um", descricao: "texto", prioridade: "alta", entrega: "2020-01-05", checklist: [
        { id: "i1", texto: "Comprar pão", feito: true }, { id: "i2", texto: "Lavar louça", feito: false }
      ] },
      { id: "c2", titulo: "Dois", descricao: "", prioridade: "baixa", entrega: hoje() }
    ],
    fazendo: [],
    feito: []
  }
});

// Espera até a condição valer. Tempos fixos falham quando o servidor demora um pouco mais.
async function esperarAte(condicao, descricao) {
  for (let tentativa = 0; tentativa < 100; tentativa += 1) {
    if (await condicao()) return;
    await esperar(50);
  }
  throw new Error(`tempo esgotado: ${descricao}`);
}

// Navega ou recarrega e espera a página nova, e não a anterior, terminar de carregar.
async function carregarPagina(metodo, parametros) {
  await js("window.paginaAnterior = true");
  await comando(metodo, parametros);
  // Durante a troca de página, a consulta pode falhar.
  await esperarAte(() => js(`!window.paginaAnterior && document.readyState === "complete"`).catch(() => false), "carregar a página");
  await esperar(100);
}

async function abrir(conteudo = quadroBase(), tema = "claro") {
  const bruto = typeof conteudo === "string" ? conteudo : JSON.stringify(conteudo);
  await carregarPagina("Page.navigate", { url: urlApp });
  await js(`localStorage.clear();
    localStorage.setItem("${chave}", ${JSON.stringify(bruto)});
    localStorage.setItem("kanban-tema", "${tema}")`);
  erros = [];
  dialogos = [];
  await carregarPagina("Page.reload");
}

const salvo = () => js(`JSON.parse(localStorage.getItem("${chave}"))`);
const ordem = async () => Object.values((await salvo()).cards).map(lista => lista.map(card => card.id).join()).join("|");
const existe = seletor => js(`Boolean(document.querySelector(${JSON.stringify(seletor)}))`);
const modalAberto = () => existe("#modal-card[open]");
const focar = seletor => js(`document.querySelector(${JSON.stringify(seletor)}).focus()`);
const digitar = text => comando("Input.insertText", { text });

const centro = seletor => js(`(() => {
  const caixa = document.querySelector(${JSON.stringify(seletor)}).getBoundingClientRect();
  return [caixa.x + caixa.width / 2, caixa.y + caixa.height / 2];
})()`);
const mouse = (type, [x, y], clickCount = 1, buttons = 0) =>
  comando("Input.dispatchMouseEvent", { type, x, y, button: "left", buttons, clickCount });

async function clicarEm(ponto, vez = 1) {
  await mouse("mouseMoved", ponto);
  await mouse("mousePressed", ponto, vez, 1);
  await mouse("mouseReleased", ponto, vez);
  await esperar(80);
}
const clicar = async (seletor, vez) => clicarEm(await centro(seletor), vez);

async function duploClique(seletor) {
  const ponto = await centro(seletor);
  await clicarEm(ponto, 1);
  await clicarEm(ponto, 2);
  await esperar(350);
}

async function abrirModal() {
  await abrir();
  await clicar(titulo1);
  await esperar(350);
  conferir(await modalAberto(), "o modal não abriu");
}

const codigos = { Enter: 13, Escape: 27, ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40 };
async function tecla(key, { ctrl = false } = {}) {
  const dados = { key, code: key, modifiers: ctrl ? 2 : 0, windowsVirtualKeyCode: codigos[key] };
  await comando("Input.dispatchKeyEvent", { type: "keyDown", ...dados, ...(key === "Enter" && { text: "\r" }) });
  await comando("Input.dispatchKeyEvent", { type: "keyUp", ...dados });
  await esperar(80);
}

async function importar(quadro) {
  const avisosAntes = dialogos.length;
  await js(`(() => {
    const dados = new DataTransfer();
    dados.items.add(new File([${JSON.stringify(JSON.stringify(quadro))}], "kanban.json"));
    const entrada = document.querySelector("#arquivo-importacao");
    entrada.files = dados.files;
    entrada.dispatchEvent(new Event("change"));
  })()`);
  // Toda importação termina em um aviso: a confirmação ou o erro.
  await esperarAte(() => dialogos.length > avisosAntes, "aviso da importação");
  await esperar(100);
}

// Execução dos casos.
let total = 0;
let falhas = 0;

function conferir(condicao, detalhe = "resultado inesperado") {
  if (!condicao) throw new Error(typeof detalhe === "string" ? detalhe : JSON.stringify(detalhe));
}

function igual(obtido, esperado) {
  conferir(JSON.stringify(obtido) === JSON.stringify(esperado),
    `esperado ${JSON.stringify(esperado)}, obtido ${JSON.stringify(obtido)}`);
}

async function teste(nome, executar) {
  total += 1;
  erros = [];
  try {
    await executar();
    conferir(erros.length === 0, `erro no console: ${erros.join(" | ")}`);
    console.log(`ok     ${nome}`);
  } catch (erro) {
    falhas += 1;
    console.log(`FALHA  ${nome}: ${erro.message}`);
  }
}

// Abre o chat sem a saudação inicial.
async function abrirChat() {
  await abrir();
  await clicar("#abrir-chat");
  await js('document.querySelector("#mensagens-chat").replaceChildren()');
}

// Simula o backend: guarda cada pedido em pedidosChat e devolve a resposta indicada.
const responderChat = (corpo, { status = 200, atraso = 0, semConexao = false } = {}) => js(`(() => {
  window.pedidosChat ??= [];
  window.fetch = async (url, { body }) => {
    if (url !== "/api/chat") throw new Error("endereço inesperado: " + url);
    window.pedidosChat.push(JSON.parse(body));
    await new Promise(concluir => setTimeout(concluir, ${atraso}));
    if (${semConexao}) throw new TypeError("Failed to fetch");
    return new Response(${JSON.stringify(JSON.stringify(corpo))}, { status: ${status} });
  };
})()`);

async function perguntar(texto) {
  await focar("#texto-chat");
  await digitar(texto);
  await tecla("Enter");
}

// Abre o chat e faz um pedido que a IA simulada responde com as ações indicadas.
async function pedirAcoes(acoes) {
  await abrirChat();
  await responderChat({ mensagem: "Certo.", acoes });
  await perguntar("Pedido");
}

const mensagensChat = () => js(`[...document.querySelectorAll(".mensagem-chat")]
  .map(item => [item.className.split("mensagem-").at(-1), item.textContent])`);

const titulo1 = '[data-card-id="c1"] .titulo-card';
const primeiroTitulo = async () => (await salvo()).cards["a-fazer"][0].titulo;

async function executarTestes() {
  await teste("adicionar card", async () => {
    await abrir();
    await clicar('[data-status="fazendo"] .adicionar-card');
    igual((await salvo()).cards.fazendo.map(card => card.titulo), ["Novo card"]);
  });
  await teste("Enter salva a edição do título", async () => {
    await abrir();
    await duploClique(titulo1);
    await digitar("Novo título");
    await tecla("Enter");
    igual(await primeiroTitulo(), "Novo título");
    conferir(!(await existe(".editor-card")), "o editor continuou aberto");
  });
  await teste("Esc cancela a edição do título", async () => {
    await abrir();
    await duploClique(titulo1);
    await digitar("Novo título");
    await tecla("Escape");
    igual(await primeiroTitulo(), "Um");
  });
  await teste("clicar em um botão durante a edição funciona", async () => {
    await abrir();
    await duploClique(titulo1);
    await digitar("Novo título");
    await clicar('[data-status="a-fazer"] .adicionar-card');
    igual((await salvo()).cards["a-fazer"].map(card => card.titulo), ["Novo título", "Dois", "Novo card"]);
  });
  await teste("duplo clique fora do título abre o modal", async () => {
    await abrir();
    await duploClique('[data-card-id="c1"] .icone-descricao');
    conferir(await modalAberto());
  });
  await teste("modal salva título e descrição", async () => {
    await abrirModal();
    await js('document.querySelector("#titulo-modal").select()');
    await digitar("Pelo modal");
    await js('document.querySelector("#descricao-modal").select()');
    await digitar("Outra descrição");
    await clicar(".botao-salvar");
    const card = (await salvo()).cards["a-fazer"][0];
    igual([card.titulo, card.descricao], ["Pelo modal", "Outra descrição"]);
    conferir(!(await modalAberto()), "o modal continuou aberto");
  });
  await teste("Esc, Cancelar e clique fora fecham o modal sem salvar", async () => {
    for (const fechar of [() => tecla("Escape"), () => clicar("#cancelar-modal"), () => clicarEm([30, 30])]) {
      await abrirModal();
      await digitar("Descartado");
      await fechar();
      conferir(!(await modalAberto()), "o modal continuou aberto");
      igual(await primeiroTitulo(), "Um");
    }
  });
  await teste("selecionar texto arrastando para fora mantém o modal", async () => {
    await abrirModal();
    const ponto = await centro("#titulo-modal");
    await mouse("mousePressed", ponto, 1, 1);
    await mouse("mouseMoved", [40, ponto[1]], 1, 1);
    await mouse("mouseReleased", [40, ponto[1]]);
    await esperar(80);
    conferir(await modalAberto());
  });
  await teste("mudar a prioridade salva e mantém o foco", async () => {
    await abrir();
    await js(`(() => {
      const seletor = document.querySelector('[data-card-id="c1"] .prioridade-card');
      seletor.focus();
      seletor.value = "baixa";
      seletor.dispatchEvent(new Event("change", { bubbles: true }));
    })()`);
    igual((await salvo()).cards["a-fazer"][0].prioridade, "baixa");
    conferir(await existe('[data-card-id="c1"][data-prioridade="baixa"] .prioridade-baixa:focus'), "o foco se perdeu");
  });
  await teste("modal salva e remove a data de entrega", async () => {
    await abrirModal();
    igual(await js('document.querySelector("#entrega-modal").value'), "2020-01-05");
    for (const [valor, exibido] of [["2031-12-25", "25/12"], ["", undefined]]) {
      await js(`document.querySelector("#entrega-modal").value = "${valor}"`);
      await clicar(".botao-salvar");
      igual((await salvo()).cards["a-fazer"][0].entrega, valor);
      igual(await js('document.querySelector(\'[data-card-id="c1"] time\')?.textContent'), exibido);
      await js('abrirModalCard("c1")');
    }
  });
  await teste("card mostra o progresso do checklist", async () => {
    await abrir();
    igual(await js('document.querySelector(\'[data-card-id="c1"] .checklist-card\').title'), "Checklist: 1 de 2 concluídas");
    conferir(!(await existe('[data-card-id="c2"] .checklist-card')), "card sem checklist mostrou o progresso");
  });
  await teste("modal adiciona, marca, edita e remove subtarefas", async () => {
    await abrirModal();
    igual(await js('document.querySelector("#progresso-checklist-modal").textContent'), "(1/2)");
    await focar("#novo-item-checklist");
    await digitar("Pagar conta");
    await tecla("Enter");
    conferir(await modalAberto(), "Enter na nova subtarefa fechou o modal");
    igual(await js('document.querySelector("#novo-item-checklist").value'), "");
    await clicar('[data-item-id="i2"] .marcar-item-checklist');
    await clicar('[data-item-id="i1"] .remover-item-checklist');
    await js('document.querySelector(\'[data-item-id="i2"] .texto-item-checklist\').select()');
    await digitar("Lavar a louça");
    igual(await js('document.querySelector("#progresso-checklist-modal").textContent'), "(1/2)");
    await clicar(".botao-salvar");
    const { checklist } = (await salvo()).cards["a-fazer"][0];
    igual(checklist.map(item => [item.texto, item.feito]), [["Lavar a louça", true], ["Pagar conta", false]]);
    igual(await js('document.querySelector(\'[data-card-id="c1"] .checklist-card span\').textContent'), "☑ 1/2");
  });
  await teste("cancelar o modal descarta mudanças no checklist", async () => {
    await abrirModal();
    await clicar('[data-item-id="i1"] .remover-item-checklist');
    await clicar("#cancelar-modal");
    igual((await salvo()).cards["a-fazer"][0].checklist.length, 2);
    await js('abrirModalCard("c1")');
    igual(await js('document.querySelectorAll(".item-checklist").length'), 2);
  });
  await teste("busca encontra o texto das subtarefas", async () => {
    await abrir();
    await focar("#busca-cards");
    await digitar("louça");
    igual(await js('[...document.querySelectorAll(".card:not([hidden])")].map(card => card.dataset.cardId).join()'), "c1");
  });
  await teste("avisos de entrega seguem o dia local, a coluna e a virada do dia", async () => {
    // 22h30 em São Paulo: em UTC já é dia 11.
    await comando("Emulation.setTimezoneOverride", { timezoneId: "America/Sao_Paulo" });
    const { result } = await comando("Page.addScriptToEvaluateOnNewDocument", { source: `
      window.agoraTeste = "2026-03-10T22:30:00-03:00";
      window.Date = class extends Date {
        constructor(...partes) { super(...(partes.length ? partes : [window.agoraTeste])); }
      };` });
    try {
      const datas = ["2026-03-09", "2026-03-10", "2026-03-11"];
      const criar = prefixo => datas.map((entrega, i) => ({ id: prefixo + i, titulo: "Card", entrega }));
      const quadro = quadroBase();
      quadro.colunas.push({ id: "outra", titulo: "Feito" });
      quadro.cards = { "a-fazer": criar("a"), fazendo: [], feito: criar("f"), outra: criar("o") };
      await abrir(quadro);
      const avisos = id => js(`[...document.querySelectorAll('[data-status="${id}"] time')].map(data => [data.textContent, data.className])`);
      const semAviso = [["09/03", ""], ["10/03", ""], ["11/03", ""]];
      igual(await avisos("a-fazer"), [["09/03", "entrega-atrasada"], ["10/03", "entrega-hoje"], ["11/03", ""]]);
      igual(await avisos("feito"), semAviso);
      igual(await avisos("outra"), semAviso);

      await focar('[data-card-id="f0"]');
      await tecla("ArrowLeft", { ctrl: true });
      igual(await avisos("fazendo"), [["09/03", "entrega-atrasada"]]);
      await tecla("ArrowRight", { ctrl: true });
      igual(await avisos("feito"), semAviso);

      await js('window.agoraTeste = "2026-03-11T00:00:30-03:00"; verificarViradaDoDia()');
      igual(await avisos("a-fazer"), [["09/03", "entrega-atrasada"], ["10/03", "entrega-atrasada"], ["11/03", "entrega-hoje"]]);
    } finally {
      await comando("Page.removeScriptToEvaluateOnNewDocument", { identifier: result.identifier });
      await comando("Emulation.setTimezoneOverride", { timezoneId: "" });
    }
  });
  await teste("a coluna Feito mostra o contador de concluídos, sem depender do filtro", async () => {
    const quadro = quadroBase();
    quadro.cards.feito.push({ id: "c3", titulo: "Três" }, { id: "c4", titulo: "Quatro" });
    await abrir(quadro);
    const lido = () => js('document.querySelector(".contador-concluidos")?.textContent');
    igual(await lido(), "✓ 2");
    igual(await js('document.querySelectorAll(".contador-concluidos").length'), 1);
    await focar("#busca-cards");
    await digitar("três");
    igual(await lido(), "✓ 2");
    await clicar("#limpar-filtros");
    await clicar('[data-card-id="c3"] .excluir-card');
    igual(await lido(), "✓ 1");
    await clicar("#desfazer-exclusao");
    igual(await lido(), "✓ 2");
  });
  await teste("excluir e desfazer", async () => {
    await abrir();
    await clicar('[data-card-id="c1"] .excluir-card');
    igual(await ordem(), "c2||");
    await clicar("#desfazer-exclusao");
    igual(await ordem(), "c1,c2||");
  });
  await teste("buscar, filtrar por prioridade e limpar", async () => {
    const visiveis = () => js('[...document.querySelectorAll(".card:not([hidden])")].map(card => card.dataset.cardId).join()');
    await abrir();
    await focar("#busca-cards");
    await digitar("TEXTO");
    igual([await visiveis(), await js('document.querySelector(".contador").textContent')], ["c1", "1"]);
    await clicar("#limpar-filtros");
    igual(await visiveis(), "c1,c2");
    await js('(() => { const filtro = document.querySelector("#filtro-prioridade"); filtro.value = "baixa"; filtro.dispatchEvent(new Event("change")); })()');
    igual(await visiveis(), "c2");
  });
  await teste("card criado com filtro ativo fica visível", async () => {
    await abrir();
    await focar("#busca-cards");
    await digitar("um");
    await clicar('[data-status="feito"] .adicionar-card');
    conferir(await existe('[data-status="feito"] .card:not([hidden])'));
  });
  await teste("arrastar e soltar move o card", async () => {
    await abrir();
    await js(`(() => {
      const dataTransfer = new DataTransfer();
      const card = document.querySelector('[data-card-id="c1"]');
      const destino = document.querySelector('[data-status="feito"] .lista-cards');
      const disparar = (tipo, alvo) => alvo.dispatchEvent(
        new DragEvent(tipo, { bubbles: true, cancelable: true, dataTransfer, clientY: 300 }));
      disparar("dragstart", card);
      disparar("dragover", destino);
      disparar("drop", destino);
    })()`);
    igual(await ordem(), "c2||c1");
    conferir(!(await existe(".destino-ativo, .arrastando")), "o destaque do arraste ficou na tela");
  });
  await teste("Enter no card abre o modal", async () => {
    await abrir();
    await focar('[data-card-id="c1"]');
    await tecla("Enter");
    conferir(await modalAberto());
  });
  await teste("Ctrl + setas movem o card e mantêm o foco", async () => {
    await abrir();
    await focar('[data-card-id="c1"]');
    const passos = [
      ["ArrowUp", "c1,c2||"], ["ArrowLeft", "c1,c2||"], ["ArrowDown", "c2,c1||"], ["ArrowRight", "c2|c1|"],
      ["ArrowRight", "c2||c1"], ["ArrowRight", "c2||c1"], ["ArrowLeft", "c2|c1|"]
    ];
    for (const [seta, esperado] of passos) {
      await tecla(seta, { ctrl: true });
      igual(await ordem(), esperado);
      conferir(await existe('[data-card-id="c1"]:focus'), "o foco se perdeu");
    }
  });
  await teste("mover com filtro pula os cards ocultos", async () => {
    const quadro = quadroBase();
    quadro.cards["a-fazer"].push({ id: "c3", titulo: "Um três" });
    await abrir(quadro);
    await focar("#busca-cards");
    await digitar("um");
    await focar('[data-card-id="c1"]');
    await tecla("ArrowDown", { ctrl: true });
    igual(await ordem(), "c2,c3,c1||");
  });
  await teste("criar e renomear coluna", async () => {
    await abrir();
    await js('document.querySelector(".nova-coluna").click()');
    await clicar('[data-status="fazendo"] .renomear-coluna');
    igual((await salvo()).colunas.map(coluna => coluna.titulo), ["A fazer", "Revisão", "Feito", "Revisão"]);
  });
  await teste("excluir colunas mantém a última", async () => {
    await abrir();
    await clicar('[data-card-id="c1"] .excluir-card');
    for (const id of ["a-fazer", "fazendo", "feito"]) await clicar(`[data-status="${id}"] .excluir-coluna`);
    igual((await salvo()).colunas.map(coluna => coluna.id), ["feito"]);
    conferir(await existe("#toast-exclusao[hidden]"), "o Desfazer ficou aberto sem a coluna do card");
    await carregarPagina("Page.reload");
    igual(await js('document.querySelectorAll(".coluna").length'), 1);
  });
  await teste("formato antigo é convertido", async () => {
    await abrir({ "a-fazer": [{ id: "v", titulo: "Velho" }], fazendo: [], feito: [] });
    igual(await js('document.querySelector(".titulo-card").textContent'), "Velho");
    igual(dialogos, []);
  });
  await teste("dados corrompidos são preservados", async () => {
    await abrir("{quebrado");
    await clicar('[data-status="a-fazer"] .adicionar-card');
    igual(await js('localStorage.getItem("kanban-simples-cards-backup")'), "{quebrado");
  });
  await teste("importar aceita cards só com os campos básicos", async () => {
    await abrir();
    const quadro = quadroBase();
    quadro.cards.feito.push({ id: "c9", titulo: "Importado" });
    await importar(quadro);
    igual(await ordem(), "c1,c2||c9");
    const { prioridade, entrega, checklist } = (await salvo()).cards.feito[0];
    igual([prioridade, entrega, checklist], ["media", "", []]);
  });
  await teste("importar recusa arquivo inválido sem alterar o quadro", async () => {
    for (const invalido of [{ id: "c1", titulo: "Repetido" }, { id: "c9", titulo: "X", prioridade: "urgente" },
      { id: "c9", titulo: "X", entrega: "2026-02-30" }, { id: "c9", titulo: "X", checklist: "não é lista" },
      { id: "c9", titulo: "X", checklist: [{ id: "i9", texto: "Sem feito" }] }]) {
      await abrir();
      const quadro = quadroBase();
      quadro.cards.feito.push(invalido);
      await importar(quadro);
      igual([await ordem(), dialogos.length], ["c1,c2||", 1]);
    }
  });
  await teste("alteração em outra aba aparece nesta", async () => {
    await abrir();
    const quadro = quadroBase();
    quadro.cards.feito.push({ id: "c9", titulo: "Outra aba" });
    await js(`(() => {
      const newValue = ${JSON.stringify(JSON.stringify(quadro))};
      localStorage.setItem("${chave}", newValue);
      dispatchEvent(new StorageEvent("storage", { key: "${chave}", newValue }));
    })()`);
    conferir(await existe('[data-status="feito"] [data-card-id="c9"]'));
  });
  await teste("o assistente abre pelo botão e fecha com Esc", async () => {
    await abrir();
    conferir(await existe("#painel-chat[hidden]"), "o painel começou aberto");
    await clicar("#abrir-chat");
    conferir(await existe("#painel-chat:not([hidden]) #texto-chat:focus"), "o painel não abriu com o foco no campo");
    await tecla("Escape");
    conferir(await existe("#painel-chat[hidden]"), "o painel não fechou");
    conferir(await existe('#abrir-chat[aria-expanded="false"]:focus'), "o foco não voltou ao botão");
  });
  await teste("o chat envia histórico, quadro e data, e não altera o quadro", async () => {
    await abrirChat();
    const antes = await js("({ colunas, cards })");
    await responderChat({ mensagem: "<b>Um</b>\nestá atrasado", acoes: [] });
    await perguntar("O que está atrasado?");
    igual(await mensagensChat(), [["usuaria", "O que está atrasado?"], ["assistente", "<b>Um</b>\nestá atrasado"]]);
    conferir(!(await existe("#mensagens-chat b")), "a resposta entrou como HTML");
    await js('document.querySelector(\'[data-card-id="c2"] .excluir-card\').click()');
    const depois = await salvo();
    await perguntar("E a prioridade?");
    const [primeiro, segundo] = await js("window.pedidosChat");
    igual([primeiro.quadro, primeiro.hoje, primeiro.mensagens], [antes, hoje(), [{ autor: "usuaria", texto: "O que está atrasado?" }]]);
    igual([segundo.quadro, segundo.mensagens.map(mensagem => mensagem.autor)], [depois, ["usuaria", "assistente", "usuaria"]]);
    igual(await salvo(), depois);
  });
  await teste("o chat indica a espera e não envia duas vezes", async () => {
    await abrirChat();
    await responderChat({ mensagem: "Pronto", acoes: [] }, { atraso: 400 });
    await perguntar("Oi");
    conferir(await existe(".mensagem-espera"), "faltou indicar a espera");
    await perguntar("De novo");
    igual(await js("window.pedidosChat.length"), 1);
    await esperar(500);
    conferir(!(await existe(".mensagem-espera, #enviar-chat:disabled")), "a espera não terminou");
    igual(await js('document.querySelector("#texto-chat").value'), "De novo");
  });
  await teste("enviar pelo botão mantém o foco no chat", async () => {
    await abrirChat();
    await responderChat({ mensagem: "Pronto", acoes: [] });
    await focar("#texto-chat");
    await digitar("Oi");
    await clicar("#enviar-chat");
    igual((await mensagensChat()).at(-1), ["assistente", "Pronto"]);
    conferir(await existe("#texto-chat:focus"), "o foco saiu do campo");
  });
  await teste("erro no chat é explicado e devolve a pergunta ao campo", async () => {
    await abrirChat();
    for (const [corpo, opcoesResposta, trecho] of [
      [{ detail: "A IA demorou demais." }, { status: 504 }, "A IA demorou demais."],
      [{ detail: [{ msg: "interno" }] }, { status: 422 }, "Algo deu errado"],
      [null, { semConexao: true }, "Não foi possível falar com o servidor"]
    ]) {
      await responderChat(corpo, opcoesResposta);
      await js('document.querySelector("#texto-chat").value = ""');
      await perguntar("Oi");
      const [tipo, texto] = (await mensagensChat()).at(-1);
      igual([tipo, texto.startsWith(trecho)], ["erro", true]);
      igual(await js('document.querySelector("#texto-chat").value'), "Oi");
    }
    await responderChat({ mensagem: "Agora sim", acoes: [] });
    await tecla("Enter");
    igual((await js("window.pedidosChat")).at(-1).mensagens.length, 1);
    igual((await mensagensChat()).at(-1), ["assistente", "Agora sim"]);
  });
  await teste("a IA cria um card, visível mesmo com filtro ativo", async () => {
    await abrirChat();
    await js('filtroPrioridade.value = "baixa"; aplicarFiltros()');
    await responderChat({ mensagem: "Criado.", acoes: [
      { tipo: "criar_card", titulo: " <i>Pagar</i> conta ", coluna: "fazendo", prioridade: "alta", entrega: "2031-02-03",
        descricao: "Luz", checklist: [{ texto: "Achar boleto", feito: false }], card_id: null },
      { tipo: "criar_card", titulo: "Simples", coluna: "fazendo", descricao: null, prioridade: null, entrega: null, checklist: null }
    ] });
    await perguntar("Crie");
    const [completo, simples] = (await salvo()).cards.fazendo;
    igual([completo.titulo, completo.prioridade, completo.entrega, completo.descricao], ["<i>Pagar</i> conta", "alta", "2031-02-03", "Luz"]);
    igual(completo.checklist.map(item => [item.texto, item.feito, typeof item.id]), [["Achar boleto", false, "string"]]);
    igual([simples.prioridade, simples.entrega, simples.descricao, simples.checklist], ["media", "", "", []]);
    conferir(await existe(`[data-card-id="${completo.id}"]:not([hidden])`), "o filtro escondeu o card criado");
    conferir(!(await existe("#quadro i, #mensagens-chat i")), "o título entrou como HTML");
    igual((await mensagensChat()).at(-1), ["acao", "Criado: “<i>Pagar</i> conta”, em Fazendo\nCriado: “Simples”, em Fazendo"]);
    const { cards: antes } = await salvo();
    await carregarPagina("Page.reload");
    igual([(await salvo()).cards, await js('document.querySelectorAll(\'[data-status="fazendo"] .card\').length')], [antes, 2]);
  });
  await teste("a IA pode omitir a coluna ao criar ou citá-la pelo título", async () => {
    await pedirAcoes([
      { tipo: "criar_card", titulo: "Sem coluna", coluna: null },
      { tipo: "criar_card", titulo: "Pelo título", coluna: "Fazendo" }
    ]);
    const { cards } = await salvo();
    igual([cards["a-fazer"].at(-1).titulo, cards.fazendo.map(card => card.titulo)], ["Sem coluna", ["Pelo título"]]);
  });
  await teste("a IA não edita um card aberto no modal, que sobrescreveria a mudança", async () => {
    await abrirChat();
    await responderChat({ mensagem: "Certo.", acoes: [
      { tipo: "editar_card", card_id: "c1", entrega: "2031-01-01" }, { tipo: "editar_card", card_id: "c2", titulo: "Editado" }
    ] }, { atraso: 600 });
    await perguntar("Pedido");
    await js('abrirModalCard("c1")');
    await esperarAte(() => existe(".mensagem-acao"), "a ação da IA");
    igual((await salvo()).cards["a-fazer"].map(card => [card.titulo, card.entrega]), [["Um", "2020-01-05"], ["Editado", hoje()]]);
    conferir((await mensagensChat()).at(-1)[1].includes("aberto para edição"), "faltou o aviso");
  });
  await teste("a IA move um card", async () => {
    await pedirAcoes([{ tipo: "mover_card", card_id: "c1", coluna: "feito" }]);
    igual(await ordem(), "c2||c1");
    conferir(await existe('[data-status="feito"] [data-card-id="c1"]'), "a tela não mudou");
  });
  await teste("a IA edita só os campos pedidos", async () => {
    await pedirAcoes([
      { tipo: "editar_card", card_id: "c1", titulo: null, prioridade: "baixa", entrega: "", descricao: null,
        checklist: [{ texto: "Lavar louça", feito: true }, { texto: "Nova", feito: false }] },
      { tipo: "editar_card", card_id: "c2", titulo: "Dois e meio" }
    ]);
    const [um, dois] = (await salvo()).cards["a-fazer"];
    igual([um.titulo, um.prioridade, um.entrega, um.descricao], ["Um", "baixa", "", "texto"]);
    igual(um.checklist.map(item => [item.texto, item.feito]), [["Lavar louça", true], ["Nova", false]]);
    igual(um.checklist[0].id, "i2");
    igual([dois.titulo, dois.prioridade], ["Dois e meio", "baixa"]);
  });
  await teste("a IA só exclui depois da confirmação", async () => {
    const excluir = [{ tipo: "excluir_card", card_id: "c1" }, { tipo: "excluir_card", card_id: "c2" }, { tipo: "excluir_card", card_id: "c1" }];
    await pedirAcoes(excluir);
    igual(await ordem(), "c1,c2||");
    igual(await js('[...document.querySelectorAll(".confirmacao-chat li")].map(item => item.textContent)'), ["Um", "Dois"]);
    await clicar(".confirmacao-chat .botao-cancelar");
    igual([await ordem(), (await mensagensChat()).at(-1)], ["c1,c2||", ["acao", "Exclusão cancelada."]]);
    conferir(!(await existe(".confirmacao-chat button")), "os botões continuaram depois de cancelar");

    await pedirAcoes(excluir);
    await clicar(".confirmacao-chat .botao-salvar");
    igual([await ordem(), (await mensagensChat()).at(-1)], ["||", ["acao", "2 cards excluídos."]]);
    conferir(await existe("#texto-chat:focus"), "o foco não voltou ao campo");
  });
  await teste("confirmar a exclusão de um card que já saiu do quadro avisa", async () => {
    await pedirAcoes([{ tipo: "excluir_card", card_id: "c1" }]);
    await js('document.querySelector(\'[data-card-id="c1"] .excluir-card\').click()');
    await clicar(".confirmacao-chat .botao-salvar");
    igual([await ordem(), (await mensagensChat()).at(-1)[0]], ["c2||", "erro"]);
  });
  await teste("várias ações são aplicadas na ordem, e as inválidas viram avisos", async () => {
    await pedirAcoes([
      { tipo: "mover_card", card_id: "c2", coluna: "feito" },
      { tipo: "mover_card", card_id: "nao-existe", coluna: "feito" },
      { tipo: "editar_card", card_id: "c2", titulo: "Depois de mover" },
      { tipo: "mover_card", card_id: "c1", coluna: "feito" }
    ]);
    igual(await ordem(), "||c2,c1");
    const [, , feitas, problemas] = await mensagensChat();
    igual(feitas, ["acao", "Movido: “Dois”, para Feito\nEditado: “Depois de mover”\nMovido: “Um”, para Feito"]);
    igual(problemas, ["erro", "O card pedido não existe mais no quadro."]);
  });
  await teste("ações inválidas da IA não mudam nada", async () => {
    for (const acao of [
      null, { tipo: "apagar_tudo" }, { tipo: "excluir_card", card_id: null },
      { tipo: "criar_card", titulo: "X", coluna: "nao-existe" }, { tipo: "criar_card", titulo: "X", coluna: "__proto__" },
      { tipo: "criar_card", titulo: " ", coluna: "feito" }, { tipo: "criar_card", titulo: null, coluna: "feito" },
      { tipo: "mover_card", card_id: "c1", coluna: null }, { tipo: "mover_card", card_id: "c1", coluna: "a-fazer" },
      { tipo: "editar_card", card_id: "c1" }, { tipo: "editar_card", card_id: "c1", titulo: "" },
      { tipo: "editar_card", card_id: "c1", titulo: "Y", entrega: "2026-02-30" },
      { tipo: "editar_card", card_id: "c1", titulo: "Y", prioridade: "urgente" },
      { tipo: "editar_card", card_id: "c1", titulo: "Y", checklist: [{ texto: "", feito: true }] }
    ]) {
      await abrirChat();
      const antes = await js("({ colunas, cards })");
      await responderChat({ mensagem: "Certo.", acoes: [acao] });
      await perguntar("Pedido");
      igual([acao, await js("({ colunas, cards })")], [acao, antes]);
      igual([acao, (await mensagensChat()).map(([tipo]) => tipo)], [acao, ["usuaria", "assistente", "erro"]]);
    }
  });
  await teste("a resposta da IA não descarta um título em edição", async () => {
    await abrirChat();
    await responderChat({ mensagem: "Certo.", acoes: [{ tipo: "mover_card", card_id: "c2", coluna: "feito" }] }, { atraso: 1200 });
    await perguntar("Pedido");
    await js('iniciarEdicao(document.querySelector(\'[data-card-id="c1"]\'))');
    await digitar("Em edição");
    await esperarAte(() => existe(".mensagem-acao"), "a ação da IA");
    igual([await ordem(), await primeiroTitulo()], ["c1||c2", "Em edição"]);
  });
  for (const tema of ["claro", "escuro"]) {
    await teste(`textos principais legíveis no tema ${tema}`, async () => {
      await abrir(undefined, tema);
      const contrastes = await medirContrastes();
      const baixos = Object.entries(contrastes).filter(([, valor]) => valor < 4.5);
      conferir(baixos.length === 0, `contraste abaixo de 4,5: ${JSON.stringify(baixos)}`);
    });
  }
}

async function medirContrastes() {
  await js(`document.querySelector('[data-status="feito"]').classList.add("destino-ativo");
    document.querySelector("#toast-exclusao").hidden = false;
    painelChat.hidden = false;
    pedirConfirmacaoDeExclusao([{ id: "c1", titulo: "Um" }]);
    ["usuaria", "espera", "erro", "acao"].forEach(tipo => mostrarMensagemChat("Texto", tipo));
    abrirModalCard("c1")`);
  await esperar(400);
  return js(`(() => {
    const cor = texto => texto.match(/[\\d.]+/g).map(Number);
    const luz = canais => canais.slice(0, 3)
      .map(valor => valor / 255)
      .map(valor => valor <= 0.03928 ? valor / 12.92 : ((valor + 0.055) / 1.055) ** 2.4)
      .reduce((soma, valor, i) => soma + valor * [0.2126, 0.7152, 0.0722][i], 0);
    const fundo = elemento => {
      const camadas = [];
      for (let item = elemento; item; item = item.parentElement) camadas.push(cor(getComputedStyle(item).backgroundColor));
      return camadas.reverse().reduce((base, camada) => {
        const opacidade = camada[3] ?? 1;
        return base.map((valor, i) => camada[i] * opacidade + valor * (1 - opacidade));
      }, [255, 255, 255]);
    };
    const seletores = ["h1", "#busca-cards", ".limpar-filtros", ".titulo-card", ".entrega-atrasada", ".entrega-hoje", ".destino-ativo h2",
      ".checklist-card", "#titulo-modal", ".texto-item-checklist", ".adicionar-item-checklist", ".botao-cancelar", ".botao-salvar", "#desfazer-exclusao",
      "#titulo-chat", ".mensagem-usuaria", ".mensagem-assistente", ".mensagem-espera", ".mensagem-erro", ".mensagem-acao",
      ".confirmacao-chat li", ".confirmacao-chat .botao-cancelar", ".confirmacao-chat .botao-salvar", "#texto-chat", "#enviar-chat", ".aviso-chat"];
    return Object.fromEntries(seletores.map(seletor => {
      const elemento = document.querySelector(seletor);
      const [menor, maior] = [luz(cor(getComputedStyle(elemento).color)), luz(fundo(elemento))].sort((a, b) => a - b);
      return [seletor, Number(((maior + 0.05) / (menor + 0.05)).toFixed(1))];
    }));
  })()`);
}

async function salvarCapturas(pasta) {
  mkdirSync(pasta, { recursive: true });
  for (const tema of ["claro", "escuro"]) {
    for (const modal of [false, true]) {
      const quadro = quadroBase();
      quadro.cards.fazendo.push({ id: "c3", titulo: "Entrega futura com um título bem mais longo", entrega: "2099-12-31" });
      quadro.cards.feito.push({ id: "c4", titulo: "Entregue", entrega: "2020-01-05" });
      await abrir(quadro, tema);
      if (modal) await js('abrirModalCard("c1")');
      await esperar(200);
      const { result } = await comando("Page.captureScreenshot");
      const arquivo = join(pasta, `${tema}${modal ? "-modal" : ""}.png`);
      writeFileSync(arquivo, Buffer.from(result.data, "base64"));
      console.log(`captura: ${arquivo}`);
    }
  }
}

try {
  conexao = await conectar();
  conexao.onmessage = receber;
  await comando("Page.enable");
  await comando("Runtime.enable");
  // Sem janela, a página não recebe foco por conta própria.
  await comando("Emulation.setFocusEmulationEnabled", { enabled: true });
  await executarTestes();
  if (opcoes.capturas) await salvarCapturas(resolve(opcoes.capturas));
  console.log(`\n${total - falhas} de ${total} testes passaram.`);
  process.exitCode = falhas ? 1 : 0;
} catch (erro) {
  console.error("Não foi possível concluir os testes:", erro);
  process.exitCode = 2;
} finally {
  if (conexao) comando("Browser.close");
  await Promise.race([encerrado, esperar(3000)]);
  processo.kill();
  conexao?.close();
  try {
    rmSync(perfil, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  } catch {
    console.warn(`Não foi possível apagar o perfil temporário: ${perfil}`);
  }
}
