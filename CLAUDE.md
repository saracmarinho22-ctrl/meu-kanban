# Meu Kanban

Quadro Kanban pessoal: frontend em HTML, CSS e JavaScript puros, sem dependências nem build, entregue por um backend FastAPI em um container Docker.

## Como executar e verificar

- Inicie com `scripts/start-windows.ps1`, `start-mac.sh` ou `start-linux.sh` e abra http://localhost:8000. Os scripts `stop-*` encerram. Rode o `start-*` de novo depois de mudar o código: a imagem leva uma cópia dele.
- Testes do frontend (Node 22+ e Chrome ou Edge): `node .claude/skills/kanban-padroes/scripts/testar.mjs`. Com `--url http://localhost:8000`, testam o app no container.
- Testes do backend: `docker build --target testes --progress plain .`.
- Testes dos hooks do Claude Code (`.claude/hooks`): `node --test .claude/hooks/testes/hooks.test.mjs`.
- Verificação de sintaxe: `node --check frontend/src/js/<arquivo>.js` (um arquivo por vez).
- Depois de mudar algo, rode os testes e confira no navegador o que eles não cobrem, nos temas claro e escuro: criar, editar (modal e duplo clique), arrastar, mover com Ctrl + setas, criar/renomear/excluir colunas, filtrar, excluir/desfazer, exportar/importar.

## Estrutura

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
    app.js            Eventos e inicialização
backend/              Projeto uv
  app/main.py         Servidor FastAPI, que entrega o frontend
  app/chat.py         Rota POST /api/chat e chamada à IA
  tests/              Testes com pytest
scripts/              Iniciar e parar o app no Windows, Mac e Linux
Dockerfile            Imagem do app e etapa de testes do backend
```

Os arquivos de `frontend/src/js` são scripts clássicos e compartilham o escopo global: não repita nomes de topo entre eles. A ordem em `frontend/index.html` importa: `config.js` e `dados.js` primeiro, `app.js` por último. Código executado durante o carregamento só pode usar o que já foi carregado. Ao criar um arquivo, inclua-o em `index.html`.

Em `backend/app/main.py`, declare as rotas antes do `app.mount("/", ...)`, que captura todo o resto.

## Convenções

- Código, comentários, nomes de classes e textos da interface em português. As variáveis CSS são em inglês (`--buttonBg`).
- Indentação de 2 espaços (4 em Python), aspas duplas, ponto e vírgula no JavaScript. Finais de linha CRLF, exceto nos `.sh`, que precisam de LF. Os `.ps1` usam UTF-8 com BOM, por causa dos acentos no PowerShell 5.1.
- Texto do usuário entra no DOM por `textContent`, nunca por `innerHTML`.

## Dados

O estado fica em `colunas` e `cards` (`frontend/src/js/dados.js`) e no `localStorage`, que é separado por endereço (`localhost:8000` não vê o que foi salvo em `file://`):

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

## Chat

O histórico da conversa fica só na memória da página, em `conversa` (`chat.js`). Cada resposta traz `mensagem` e `acoes`. Quem calcula o que está atrasado é o backend (`situacao_entrega()`), com a data enviada pelo navegador, e não a IA. A regra da coluna "Feito" existe nos dois lados: ao mudar `colunaConcluida()`, mude também `coluna_concluida()`. Erros viram um `detail` em português, sem detalhes internos, e o painel o mostra.

A IA só propõe: `aplicarAcoes()` (`acoes.js`) confere cada ação no quadro atual, aplica as válidas na ordem recebida e devolve as inválidas como avisos. Campos nulos não mudam, e texto vazio limpa a descrição ou a data. Exclusões nunca são aplicadas direto: o chat lista os cards e espera o clique em Excluir.

## CSS

Cores ficam em variáveis no `:root`, com as versões escuras em `body[data-theme="escuro"]`. `--white` é fundo de superfície e fica escura no tema escuro: para texto, use `--text`, `--onAccent` ou `--toastText`.

## Visão do produto

O Meu Kanban é um app de quadro Kanban com um **assistente de IA**. Além de arrastar e editar cards, a usuária conversa com um chat que entende o quadro e age nele: cria, move, edita e exclui cards, e responde perguntas sobre as tarefas.

## Processo de desenvolvimento

Quando receber uma feature para fazer:
1. Use as ferramentas da Atlassian para ler a issue no Jira
2. Siga a skill `jira-para-pr` e o processo de 7 passos do plugin feature-dev, sem pular etapas
3. Teste a feature a fundo com testes unitários e de integração e corrija qualquer problema
4. Abra um PR usando o `gh`

## Design da IA

Sempre que escrever código que chama um LLM, use a skill `llm-openrouter` (LiteLLM via OpenRouter, modelo gpt-oss-120b com a Cerebras como provedor). Use Structured Outputs para que cada resposta traga:
- `mensagem`: o texto que aparece no chat
- `acoes`: a lista de ações para aplicar no quadro

O backend não guarda estado: a cada mensagem, o frontend envia o histórico da conversa e o estado atual do quadro (colunas e cards). Faça uma única chamada ao LLM por mensagem, sem streaming.

Antes de executar uma ação destrutiva (excluir), o frontend pede confirmação.

## Design técnico

- `frontend/`: o app atual (HTML, CSS e JS puro), com um painel de chat lateral
- `backend/`: projeto `uv` com FastAPI, que também serve o frontend como arquivos estáticos
- Endpoint principal: `POST /api/chat`
- O projeto inteiro roda num container Docker
- Scripts em `scripts/`:
  - `start-windows.ps1` / `stop-windows.ps1`
  - `start-mac.sh` / `stop-mac.sh`
  - `start-linux.sh` / `stop-linux.sh`
- O app roda em http://localhost:8000
- A chave fica em `.env` (`OPENROUTER_API_KEY`), que **nunca** vai para o git. Mantenha um `.env.example` sem valores
