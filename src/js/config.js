// Constantes e elementos da página usados por mais de um arquivo.

const colunasPadrao = [
  { id: "a-fazer", titulo: "A fazer" },
  { id: "fazendo", titulo: "Fazendo" },
  { id: "feito", titulo: "Feito" }
];
const prioridades = ["baixa", "media", "alta"];
const chaveArmazenamento = "kanban-simples-cards";
const chaveBackup = `${chaveArmazenamento}-backup`;

const tituloPadrao = "Novo card";

const quadro = document.querySelector("#quadro");
const buscaCards = document.querySelector("#busca-cards");
const filtroPrioridade = document.querySelector("#filtro-prioridade");
const toastExclusao = document.querySelector("#toast-exclusao");
const botaoDesfazerExclusao = document.querySelector("#desfazer-exclusao");
const anuncio = document.querySelector("#anuncio");
