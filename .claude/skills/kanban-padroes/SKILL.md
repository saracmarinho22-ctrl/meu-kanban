---
name: kanban-padroes
description: Padrões, receitas e teste automatizado do projeto Meu Kanban (HTML, CSS e JavaScript puros). Use sempre que for criar, alterar, corrigir, refatorar, revisar ou testar algo neste quadro Kanban - cards, colunas, modal, filtros, arrastar e soltar, atalhos de teclado, tema claro/escuro, importação/exportação ou localStorage -, mesmo que o pedido seja curto, como "coloca uma data no card", "muda a cor do botão" ou "vê se quebrou algo".
---

# Padrões do Meu Kanban

A estrutura, as convenções e o formato dos dados estão no `CLAUDE.md` da raiz. Esta skill mostra como aplicar isso nas mudanças mais comuns e como testar o resultado.

## Fluxo de trabalho

Nas receitas, `index.html` fica em `frontend/` e os scripts, em `frontend/src/js/`.

1. Leia os arquivos envolvidos antes de editar. Eles são curtos, e quase sempre já existe algo parecido para seguir.
2. Faça a menor mudança que resolve o pedido, reaproveitando funções, classes e variáveis CSS existentes.
3. Rode o teste (veja "Testar") e corrija o que falhar.
4. Se o comportamento mudou de propósito, atualize ou crie o caso de teste correspondente.
5. Se mudou a estrutura, os dados ou os atalhos, atualize `CLAUDE.md`, `AGENTS.md` e `README.md` no que couber.

Responda em português, em linguagem simples, dizendo o que foi testado e o que não foi.

## Receitas

### Adicionar um campo ao card

Um campo atravessa vários arquivos. Esquecer um deles costuma causar perda de dados silenciosa, por isso siga a lista inteira:

| Arquivo | O que fazer |
| --- | --- |
| `dados.js`, `normalizarCard()` | No retorno, dar um valor padrão quando o campo falta ou é inválido. Em `camposValidos`, aceitar `undefined`. |
| `cards.js`, `criarCard()` | Incluir o valor inicial. |
| `index.html` | Adicionar o campo ao modal, com `<label class="campo-modal" for="...">`. |
| `modal.js` | Preencher em `abrirModalCard()` e gravar no `submit`. |
| `renderizacao.js`, `criarElementoCard()` | Mostrar no card, se for útil ali. |
| `renderizacao.js`, `correspondeAoFiltro()` | Incluir, se o campo deve ser pesquisável. |
| `backend/app/chat.py`, `Card` | Incluir, se a IA deve conhecer o campo. Sem isso, ele é ignorado. |
| `backend/app/chat.py`, `Acao`, e `acoes.js`, `lerCamposDaAcao()` | Incluir, se a IA deve poder alterar o campo. |

O valor padrão importa porque o usuário já tem cards salvos e arquivos exportados sem o campo novo. Se `undefined` for recusado na importação, os arquivos antigos dele deixam de abrir.

Exemplo, para um campo de texto `etiqueta`:

```js
// em camposValidos
(card.etiqueta === undefined || typeof card.etiqueta === "string") &&
// no objeto retornado
etiqueta: typeof card.etiqueta === "string" ? card.etiqueta : "",
```

### Adicionar um botão ou controle

- **No card:** crie o elemento em `criarElementoCard()` e trate o evento no listener delegado de `#quadro`, em `app.js`, com `evento.target.closest(".minha-classe")` antes do trecho que abre o modal. Inclua a classe na lista de exceções desse trecho e na do `dragstart` (`mover.js`); sem isso, usar o controle também abre o modal ou inicia um arraste.
- **Na coluna:** use `criarBotaoColuna()` e acrescente o caso ao bloco `.acao-coluna` de `app.js`.
- **Fora do quadro:** coloque em `index.html` e ligue o evento no arquivo do assunto.

Use `<button type="button">`. Se o botão só tem um símbolo, dê a ele um `aria-label` que cite o item, como `Excluir card: Comprar pão`.

### Adicionar um atalho de teclado

Trate no `keydown` de `#quadro`, em `app.js`, conferindo `evento.target.matches(".card")` para não interferir em quem está digitando. Chame `preventDefault()` quando a tecla já faz algo no navegador. Depois de `renderizar()`, devolva o foco com `buscarElementoCard(id)?.focus()`. Se o resultado só é percebido visualmente, descreva-o em `anuncio.textContent`, para leitores de tela.

### Excluir ou substituir dados

Ofereça "Desfazer", como nos cards, ou peça `confirm()` dizendo o que será perdido, como nas colunas. Se a operação remove uma coluna ou troca o quadro inteiro, chame `concluirExclusaoPendente()`: o "Desfazer" aberto pode apontar para uma coluna que não existe mais.

### Mudar a aparência

Use as variáveis de cor existentes. Se criar uma, defina o valor claro no `:root` e o escuro em `body[data-theme="escuro"]`, a menos que sirva aos dois. Confira o contraste nos dois temas: já houve botões com texto invisível no escuro por usar `--white` como cor de texto.

## Testar

```bash
node .claude/skills/kanban-padroes/scripts/testar.mjs
```

O script precisa só do Node (22 ou mais novo) e do Chrome ou Edge. Ele abre o `frontend/index.html` direto do disco, sem precisar do Docker, em um perfil temporário, então não toca nos cards do usuário. O código de saída é 0 quando tudo passa.

- `--url http://localhost:8000` testa o app servido pelo container. Use antes de abrir um PR, com a imagem recém-construída.
- `--capturas <pasta>` salva imagens dos temas claro e escuro. Use uma pasta fora do projeto e olhe as imagens sempre que mexer no visual.
- `--navegador <caminho>` indica o executável, se ele não for encontrado.

Para um novo caso, acrescente uma chamada a `teste()` no script e confira que ela falha sem a sua mudança; um teste que nunca falha não protege nada.

O script não cobre a troca de tema pelo botão, o arquivo gerado por "Exportar" nem telas de celular. Verifique à parte se a mudança afetar isso. O Playwright MCP bloqueia `file://`; use-o em http://localhost:8000.

Para o backend, rode `docker build --target testes --progress plain .`.
