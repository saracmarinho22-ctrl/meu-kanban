# Instruções para agentes

Este arquivo orienta assistentes de código que trabalham no **Meu Kanban**, um quadro Kanban pessoal com frontend em HTML, CSS e JavaScript puros, entregue por um backend FastAPI em um container Docker.

`CLAUDE.md` traz as mesmas orientações para o Claude Code, além da visão do produto, do processo e do design da IA. Ao alterar o que é comum aos dois, atualize ambos.

## Regras principais

- Não adicione dependências, frameworks nem etapa de build sem que isso seja pedido. O frontend não tem nenhum dos três.
- O app roda em http://localhost:8000. Em `backend/app/main.py`, declare as rotas antes do `app.mount("/", ...)`, que captura todo o resto.
- Preserve a leitura dos dados que o usuário já tem salvos no navegador.
- Insira texto do usuário no DOM com `textContent`, nunca com `innerHTML`.

## Como verificar

Os testes automatizados precisam de Node 22 ou mais novo e do Chrome ou Edge. Receitas para mudanças comuns estão em `.claude/skills/kanban-padroes/SKILL.md`.

Depois de cada mudança:

1. Verifique a sintaxe de cada arquivo alterado: `node --check frontend/src/js/app.js`, por exemplo.
2. Rode os testes do frontend, `node .claude/skills/kanban-padroes/scripts/testar.mjs`, e os do backend, `docker build --target testes --progress plain .`. Se mudar `.claude/hooks`, rode também `node --test .claude/hooks/testes/hooks.test.mjs`.
3. Inicie o app com `scripts/start-windows.ps1`, `start-mac.sh` ou `start-linux.sh`, abra http://localhost:8000 e confira se não há erros no console.
4. Teste, nos temas claro e escuro, o que foi alterado e o que pode ter sido afetado:
   - criar, editar (clique e duplo clique no título), excluir e desfazer a exclusão de cards;
   - adicionar, marcar, editar e remover subtarefas do checklist no modal;
   - mover cards com o mouse e com Ctrl + setas;
   - criar, renomear e excluir colunas;
   - buscar, filtrar por prioridade, exportar e importar.

## Estrutura

Os scripts do frontend estão na ordem em que são carregados:

```text
frontend/
  index.html          Página e ordem de carregamento dos scripts
  src/css/style.css   Estilos e temas
  src/js/             Scripts do app:
    config.js         Constantes e elementos da página
    dados.js          Estado, validação e localStorage
    tema.js           Tema claro e escuro
    renderizacao.js   Desenho do quadro e filtros
    colunas.js        Criar, renomear e excluir colunas
    cards.js          Criar, excluir e editar cards
    modal.js          Janela de edição do card
    mover.js          Arrastar e soltar, e teclado
    arquivo.js        Exportar e importar
    acoes.js          Confere e aplica as ações pedidas pela IA
    chat.js           Painel de chat com a IA
    app.js            Eventos gerais e inicialização
backend/              Projeto uv
  app/main.py         Servidor FastAPI, que entrega o frontend
  app/chat.py         Rota POST /api/chat e chamada à IA
  tests/              Testes com pytest
scripts/              Iniciar e parar o app no Windows, Mac e Linux
Dockerfile            Imagem do app e etapa de testes do backend
```

- Os arquivos de `frontend/src/js` são scripts clássicos, que compartilham o escopo global. Não repita nomes de topo entre arquivos.
- `config.js` e `dados.js` vêm primeiro, e `app.js` vem por último.
- Código executado durante o carregamento só pode usar o que já foi carregado.
- Ao criar um script, inclua-o em `index.html`, antes de `app.js`.

## Convenções

- Escreva código, comentários, classes CSS e textos da interface em português. As variáveis CSS são em inglês, como `--buttonBg`.
- Use 2 espaços de indentação (4 em Python), aspas duplas, ponto e vírgula no JavaScript e finais de linha CRLF, exceto nos `.sh`, que precisam de LF. Salve os `.ps1` em UTF-8 com BOM.

## Dados

O estado fica nas variáveis `colunas` e `cards`, em `frontend/src/js/dados.js`, e é salvo no `localStorage`, que é separado por endereço (`localhost:8000` não vê o que foi salvo em `file://`):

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

## Chat

O histórico da conversa fica só na memória da página, em `conversa` (`chat.js`). Cada resposta traz `mensagem` e `acoes`. Quem calcula o que está atrasado é o backend (`situacao_entrega()`), com a data enviada pelo navegador, e não a IA. A regra da coluna "Feito" existe nos dois lados: ao mudar `colunaConcluida()`, mude também `coluna_concluida()`. Erros viram um `detail` em português, sem detalhes internos, e o painel o mostra.

A IA só propõe: `aplicarAcoes()` (`acoes.js`) confere cada ação no quadro atual, aplica as válidas na ordem recebida e devolve as inválidas como avisos. Campos nulos não mudam, e texto vazio limpa a descrição ou a data. Exclusões nunca são aplicadas direto: o chat lista os cards e espera o clique em Excluir.

Nos testes, a IA é sempre simulada. Não chame a API de verdade.

## Cuidados ao alterar o CSS

- As cores são variáveis em `:root`, e as versões do tema escuro ficam em `body[data-theme="escuro"]`.
- `--white` é cor de fundo e fica escura no tema escuro. Para texto, use `--text`, `--onAccent` ou `--toastText`.
