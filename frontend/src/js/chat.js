// Painel de chat: faz perguntas à IA sobre o quadro. Só lê os dados, nunca os altera.
const maximoMensagensEnviadas = 21;
const esperaMaximaChat = 90000;

const painelChat = document.querySelector("#painel-chat");
const botaoAbrirChat = document.querySelector("#abrir-chat");
const listaMensagensChat = document.querySelector("#mensagens-chat");
const formularioChat = document.querySelector("#formulario-chat");
const campoChat = document.querySelector("#texto-chat");
const botaoEnviarChat = document.querySelector("#enviar-chat");

// Fica só na memória: recarregar a página começa uma conversa nova.
let conversa = [];

function alternarChat(abrir) {
  painelChat.hidden = !abrir;
  botaoAbrirChat.setAttribute("aria-expanded", String(abrir));
  (abrir ? campoChat : botaoAbrirChat).focus();
}

// O tipo define o visual: "usuaria", "assistente", "espera" ou "erro".
function mostrarMensagemChat(texto, tipo) {
  const elemento = document.createElement("p");
  elemento.className = `mensagem-chat mensagem-${tipo}`;
  elemento.textContent = texto;
  listaMensagensChat.append(elemento);
  listaMensagensChat.scrollTop = listaMensagensChat.scrollHeight;
  return elemento;
}

// Envia a conversa e o quadro atual ao backend e devolve o texto da resposta.
async function perguntarIA(mensagens) {
  let resposta;
  try {
    resposta = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mensagens, quadro: { colunas, cards }, hoje: dataDeHoje() }),
      signal: AbortSignal.timeout(esperaMaximaChat)
    });
  } catch (erro) {
    throw new Error(erro.name === "TimeoutError"
      ? "A IA demorou demais para responder. Tente de novo."
      : "Não foi possível falar com o servidor. Confira se o app está rodando e tente de novo.");
  }
  const dados = await resposta.json().catch(() => null);
  if (resposta.ok && typeof dados?.mensagem === "string") return dados.mensagem;
  throw new Error(typeof dados?.detail === "string" ? dados.detail : "Algo deu errado ao responder. Tente de novo.");
}

async function enviarMensagemChat() {
  const texto = campoChat.value.trim();
  if (!texto || botaoEnviarChat.disabled) return;

  const pergunta = { autor: "usuaria", texto };
  const elementoPergunta = mostrarMensagemChat(texto, "usuaria");
  const espera = mostrarMensagemChat("Pensando…", "espera");
  campoChat.value = "";
  // Desativar o botão com o foco nele tiraria o foco do painel, e Esc deixaria de fechar.
  campoChat.focus();
  botaoEnviarChat.disabled = true;
  try {
    // O limite é ímpar para o histórico enviado sempre começar por uma pergunta.
    const resposta = await perguntarIA([...conversa, pergunta].slice(-maximoMensagensEnviadas));
    conversa.push(pergunta, { autor: "assistente", texto: resposta });
    espera.remove();
    mostrarMensagemChat(resposta, "assistente");
  } catch (erro) {
    espera.remove();
    mostrarMensagemChat(erro.message, "erro");
    // Devolve a pergunta ao campo, a não ser que outra já esteja sendo escrita.
    if (!campoChat.value) {
      campoChat.value = texto;
      elementoPergunta.remove();
    }
  } finally {
    botaoEnviarChat.disabled = false;
  }
}

botaoAbrirChat.addEventListener("click", () => alternarChat(painelChat.hidden));
document.querySelector("#fechar-chat").addEventListener("click", () => alternarChat(false));
painelChat.addEventListener("keydown", evento => {
  if (evento.key === "Escape") alternarChat(false);
});
formularioChat.addEventListener("submit", evento => {
  evento.preventDefault();
  enviarMensagemChat();
});
campoChat.addEventListener("keydown", evento => {
  // isComposing: o Enter está confirmando um acento ou caractere, não enviando.
  if (evento.key !== "Enter" || evento.shiftKey || evento.isComposing) return;
  evento.preventDefault();
  enviarMensagemChat();
});
