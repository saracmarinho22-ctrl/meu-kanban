# Meu Kanban

Quadro Kanban pessoal em HTML, CSS e JavaScript puros. Não há dependências, build nem servidor.

## Como executar e verificar

- Abra `index.html` direto no navegador (precisa funcionar em `file://`, então não use módulos ES nem `fetch` de arquivos locais).
- Testes automatizados (Node 22+ e Chrome ou Edge): `node .claude/skills/kanban-padroes/scripts/testar.mjs`.
- Verificação de sintaxe: `node --check src/js/<arquivo>.js` (um arquivo por vez).
- Depois de mudar algo, rode os testes e confira no navegador o que eles não cobrem, nos temas claro e escuro: criar, editar (modal e duplo clique), arrastar, mover com Ctrl + setas, criar/renomear/excluir colunas, filtrar, excluir/desfazer, exportar/importar.

## Estrutura

```text
index.html            Página e ordem de carregamento dos scripts
src/css/style.css     Estilos e temas
src/js/
  config.js           Constantes e elementos da página
  dados.js            Estado, validação e localStorage
  tema.js             Tema claro e escuro
  renderizacao.js     Desenho do quadro e filtros
  colunas.js          Criar, renomear e excluir colunas
  cards.js            Criar, excluir e editar cards
  modal.js            Janela de edição do card
  mover.js            Arrastar e soltar, e teclado
  arquivo.js          Exportar e importar
  app.js              Eventos e inicialização
```

Os arquivos de `src/js` são scripts clássicos e compartilham o escopo global: não repita nomes de topo entre eles. A ordem em `index.html` importa: `config.js` e `dados.js` primeiro, `app.js` por último. Código executado durante o carregamento só pode usar o que já foi carregado. Ao criar um arquivo, inclua-o em `index.html`.

## Convenções

- Código, comentários, nomes de classes e textos da interface em português. As variáveis CSS são em inglês (`--buttonBg`).
- Indentação de 2 espaços, aspas duplas, ponto e vírgula, finais de linha CRLF.
- Texto do usuário entra no DOM por `textContent`, nunca por `innerHTML`.

## Dados

O estado fica em `colunas` e `cards` (`src/js/dados.js`) e no `localStorage`:

- `kanban-simples-cards`: `{ colunas: [{ id, titulo }], cards: { [idColuna]: [{ id, titulo, descricao, prioridade, entrega, checklist }] } }`. A ordem dos arrays é a ordem na tela; `prioridade` é `baixa`, `media` ou `alta`; `entrega` é `AAAA-MM-DD` ou vazia; `checklist` é `[{ id, texto, feito }]`, com `feito` booleano (cards antigos recebem `[]`).
- `kanban-simples-cards-backup`: dados originais, quando não foi possível lê-los.
- `kanban-tema`: `claro` ou `escuro`.

Ao mudar o formato, mantenha a leitura dos dados já salvos. `carregar()` ainda migra o formato antigo, sem `colunas`. `normalizarQuadro()` valida tanto o carregamento (corrige campos inválidos) quanto a importação (`estrito: true`, recusa o arquivo). É exigida pelo menos 1 coluna, e `excluirColuna()` respeita esse mínimo.

## Cuidados no JavaScript

- Fluxo de uma alteração: mudar o estado, `salvar()` e atualizar a tela.
- `renderizar()` recria o quadro inteiro e perde o foco. Para mudanças em um só card, atualize o elemento (`mostrarTitulo`, `mostrarPrioridade`) e chame `aplicarFiltros()`.
- `aplicarFiltros()` supõe que os cards no DOM estão na mesma ordem dos dados.
- Não chame `renderizar()` ao terminar a edição do título: o `blur` vem antes do `click`, e o botão clicado sumiria. `editorAtivo` evita que o `blur` causado pela remoção do editor salve uma edição cancelada.
- O clique no card espera 250 ms antes de abrir o modal, para distingui-lo do duplo clique no título.
- Os avisos de entrega comparam com `dataDeHoje()`, no fuso do usuário; não use `toISOString()` para obter o dia atual. A coluna "Feito" (`colunaConcluida()`) mostra a data sem aviso.
- Os eventos do quadro são delegados em `#quadro`; elementos recriados não precisam de listeners próprios.

## CSS

Cores ficam em variáveis no `:root`, com as versões escuras em `body[data-theme="escuro"]`. `--white` é fundo de superfície e fica escura no tema escuro: para texto, use `--text`, `--onAccent` ou `--toastText`.
