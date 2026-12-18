# Instruções para agentes

Este arquivo orienta assistentes de código que trabalham no **Meu Kanban**, um quadro Kanban pessoal em HTML, CSS e JavaScript puros.

`CLAUDE.md` traz as mesmas orientações para o Claude Code. Ao alterar um dos dois, atualize o outro.

## Regras principais

- Não adicione dependências, frameworks nem etapa de build sem que isso seja pedido.
- O app precisa funcionar ao abrir `index.html` direto do disco (`file://`). Não use módulos ES nem `fetch` de arquivos locais.
- Preserve a leitura dos dados que o usuário já tem salvos no navegador.
- Insira texto do usuário no DOM com `textContent`, nunca com `innerHTML`.

## Como verificar

Os testes automatizados precisam de Node 22 ou mais novo e do Chrome ou Edge. Receitas para mudanças comuns estão em `.claude/skills/kanban-padroes/SKILL.md`.

Depois de cada mudança:

1. Verifique a sintaxe de cada arquivo alterado: `node --check src/js/app.js`, por exemplo.
2. Rode os testes: `node .claude/skills/kanban-padroes/scripts/testar.mjs`.
3. Abra `index.html` no navegador e confira se não há erros no console.
4. Teste, nos temas claro e escuro, o que foi alterado e o que pode ter sido afetado:
   - criar, editar (clique e duplo clique no título), excluir e desfazer a exclusão de cards;
   - adicionar, marcar, editar e remover subtarefas do checklist no modal;
   - mover cards com o mouse e com Ctrl + setas;
   - criar, renomear e excluir colunas;
   - buscar, filtrar por prioridade, exportar e importar.

## Estrutura

Os scripts estão na ordem em que são carregados:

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
  app.js              Eventos gerais e inicialização
```

- São scripts clássicos, que compartilham o escopo global. Não repita nomes de topo entre arquivos.
- `config.js` e `dados.js` vêm primeiro, e `app.js` vem por último.
- Código executado durante o carregamento só pode usar o que já foi carregado.
- Ao criar um script, inclua-o em `index.html`, antes de `app.js`.

## Convenções

- Escreva código, comentários, classes CSS e textos da interface em português. As variáveis CSS são em inglês, como `--buttonBg`.
- Use 2 espaços de indentação, aspas duplas, ponto e vírgula e finais de linha CRLF.

## Dados

O estado fica nas variáveis `colunas` e `cards`, em `src/js/dados.js`, e é salvo no `localStorage`:

| Chave | Conteúdo |
| --- | --- |
| `kanban-simples-cards` | O quadro, no formato abaixo |
| `kanban-simples-cards-backup` | Dados originais, quando não foi possível lê-los |
| `kanban-tema` | `claro` ou `escuro` |

```json
{
  "colunas": [{ "id": "a-fazer", "titulo": "A fazer" }],
  "cards": {
    "a-fazer": [
      { "id": "1", "titulo": "Exemplo", "descricao": "", "prioridade": "media", "entrega": "2026-03-10",
        "checklist": [{ "id": "a1", "texto": "Subtarefa", "feito": false }] }
    ]
  }
}
```

- A ordem das listas é a ordem na tela.
- `prioridade` é `baixa`, `media` ou `alta`.
- `entrega` é uma data `AAAA-MM-DD` ou um texto vazio.
- `checklist` é uma lista de subtarefas `{ id, texto, feito }`, com `feito` booleano. Cards sem o campo recebem uma lista vazia.
- O quadro precisa ter pelo menos uma coluna, e cada coluna precisa ter uma lista em `cards`, mesmo que vazia.
- `normalizarQuadro()` valida os dados. No carregamento, corrige campos inválidos; na importação (`estrito: true`), recusa o arquivo.
- `carregar()` também converte o formato antigo, que não tinha `colunas`.

## Cuidados ao alterar o JavaScript

- Para qualquer alteração nos dados: mude o estado, chame `salvar()` e atualize a tela.
- `renderizar()` recria o quadro inteiro, e o foco do teclado se perde. Para mudar um só card, use `mostrarTitulo()` ou `mostrarPrioridade()` e depois `aplicarFiltros()`.
- `aplicarFiltros()` depende de os cards estarem na mesma ordem nos dados e no DOM.
- Não chame `renderizar()` ao concluir a edição do título. O `blur` ocorre antes do `click`, e o botão clicado seria removido.
- Mantenha o controle por `editorAtivo`: ele impede que o `blur` causado pela remoção do editor salve uma edição cancelada.
- O clique no card espera 250 ms para abrir o modal, para não ser confundido com o duplo clique no título.
- Os avisos de entrega comparam com `dataDeHoje()`, no fuso do usuário. Não use `toISOString()` para obter o dia atual. A coluna "Feito" (`colunaConcluida()`) mostra a data sem aviso.
- Os eventos do quadro são delegados em `#quadro`. Colunas e cards recriados não precisam de listeners próprios.

## Cuidados ao alterar o CSS

- As cores são variáveis em `:root`, e as versões do tema escuro ficam em `body[data-theme="escuro"]`.
- `--white` é cor de fundo e fica escura no tema escuro. Para texto, use `--text`, `--onAccent` ou `--toastText`.
