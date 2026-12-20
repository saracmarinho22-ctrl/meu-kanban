# Meu Kanban

Quadro Kanban simples e pessoal, que roda no seu computador com Docker.

## Como usar

Com o [Docker](https://www.docker.com/products/docker-desktop/) aberto, rode na pasta do projeto:

| Sistema | Iniciar | Parar |
| --- | --- | --- |
| Windows | `powershell -ExecutionPolicy Bypass -File scripts/start-windows.ps1` | `powershell -ExecutionPolicy Bypass -File scripts/stop-windows.ps1` |
| Mac | `bash scripts/start-mac.sh` | `bash scripts/stop-mac.sh` |
| Linux | `bash scripts/start-linux.sh` | `bash scripts/stop-linux.sh` |

Depois, acesse http://localhost:8000. O app só fica acessível no seu computador.

No quadro:

- Crie, renomeie e exclua colunas.
- Clique em um card para editá-lo, ou dê um duplo clique no título para mudar só o nome.
- Defina uma data de entrega: ela fica vermelha se estiver atrasada e laranja-claro se vencer hoje, exceto na coluna "Feito".
- Monte um checklist de subtarefas no card: o progresso (ex.: ☑ 1/3) aparece no quadro.
- Arraste os cards para movê-los.
- Busque por texto (título, descrição ou subtarefa) e filtre por prioridade.
- Alterne entre tema claro e escuro.

### Teclado

| Tecla | Ação |
| --- | --- |
| Tab | Selecionar um card |
| Enter | Editar o card selecionado |
| Ctrl + ← → | Mover o card entre colunas |
| Ctrl + ↑ ↓ | Mudar a posição do card na coluna |

## Assistente de IA

O botão **Assistente** abre um chat que responde perguntas sobre o quadro, como "o que está atrasado?", e altera os cards quando você pede:

- "Crie um card Pagar internet com prioridade alta"
- "Adie o dentista para sexta-feira"
- "Marque comprar passagem como feita"
- "Mova tudo o que está atrasado para Fazendo"
- "Exclua o card do relatório" (o chat mostra os cards e pede sua confirmação)

Só as exclusões pedem confirmação, e as mudanças feitas pelo chat não têm "Desfazer". Colunas continuam sendo criadas, renomeadas e excluídas no quadro. Recarregar a página começa uma conversa nova.

Para ativá-lo:

1. Copie `.env.example` para `.env`.
2. Preencha `OPENROUTER_API_KEY` com a sua chave do [OpenRouter](https://openrouter.ai/keys). O uso é cobrado na sua conta.
3. Inicie o app de novo.

## Seus dados

O quadro fica salvo apenas no navegador em que você o usa. A exceção é o assistente: a cada mensagem, a conversa e todo o quadro são enviados ao OpenRouter para gerar a resposta. Limpar os dados do navegador apaga o quadro: use **Exportar** para guardar uma cópia e **Importar** para restaurá-la.

Se você usava o app abrindo o `index.html` direto do disco, seus cards não aparecem em http://localhost:8000, porque o navegador separa os dados por endereço. Abra `frontend/index.html`, clique em **Exportar** e importe o arquivo no novo endereço. Se o quadro antigo não aparecer ali, copie `frontend/index.html` e `frontend/src` para o lugar de onde você abria o app, exporte de lá e apague as cópias.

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

## Testes

- Frontend (Node 22+ e Chrome ou Edge): `node .claude/skills/kanban-padroes/scripts/testar.mjs`
- Backend: `docker build --target testes --progress plain .`
- Hooks do Claude Code: `node --test .claude/hooks/testes/hooks.test.mjs`
