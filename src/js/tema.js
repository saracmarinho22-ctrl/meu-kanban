// Tema claro e escuro.
const chaveTema = "kanban-tema";
const botaoTema = document.querySelector("#alternar-tema");

let temaSalvo = "claro";
try {
  temaSalvo = localStorage.getItem(chaveTema) || "claro";
} catch (erro) {
  console.warn("Não foi possível ler a preferência de tema:", erro);
}
document.body.dataset.theme = temaSalvo === "escuro" ? "escuro" : "claro";
atualizarBotaoTema();

botaoTema.addEventListener("click", () => {
  const temaEscuro = document.body.dataset.theme !== "escuro";
  document.body.dataset.theme = temaEscuro ? "escuro" : "claro";
  try {
    localStorage.setItem(chaveTema, temaEscuro ? "escuro" : "claro");
  } catch (erro) {
    console.warn("Não foi possível salvar a preferência de tema:", erro);
  }
  atualizarBotaoTema();
});

function atualizarBotaoTema() {
  const temaEscuro = document.body.dataset.theme === "escuro";
  botaoTema.textContent = temaEscuro ? "Tema claro" : "Tema escuro";
  botaoTema.setAttribute("aria-pressed", String(temaEscuro));
}
