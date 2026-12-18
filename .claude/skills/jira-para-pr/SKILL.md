---
name: jira-para-pr
description: Implementa uma issue do Jira de ponta a ponta — lê a issue pelo MCP da Atlassian, cria branch, implementa, testa, faz commit, push e abre Pull Request. Use quando o usuário passar um código de issue (ex: KAN-3) ou pedir para "fazer a issue", "pegar o card do Jira" ou "abrir PR da issue".
---

# Do Jira ao Pull Request

Issue a implementar: $ARGUMENTS

## Passos

1. **Ler a issue** pelo MCP da Atlassian: título, descrição e critérios de aceite. Se algo estiver ambíguo, pergunte antes de codar.
2. **Mover a issue para "Em andamento"** no Jira.
3. **Criar a branch** a partir da `main` atualizada:
   `git checkout main && git pull && git checkout -b feature/<CODIGO>-<titulo-curto-em-kebab-case>`
   Exemplo: `feature/KAN-3-tema-escuro`
4. **Implementar** seguindo a skill `kanban-padroes` (JS puro, cores neutras, código em português, estado no localStorage).
5. **Testar**: rode `node .claude/skills/kanban-padroes/scripts/testar.mjs` e, se tiver o MCP do Playwright, teste a funcionalidade nova no navegador. Não siga em frente com teste falhando.
6. **Commit** com o código da issue no começo:
   `KAN-3: adiciona tema escuro com variáveis CSS`
7. **Push e Pull Request** com o `gh`:
   `git push -u origin <branch>`
   `gh pr create --base main --title "<titulo da issue> (<CODIGO>)" --body "<corpo>"`
   O corpo do PR deve ter:
   - **Resumo** do que foi feito, em tópicos
   - **Plano de teste** com checkboxes
   - A linha `Resolves: <CODIGO>`
8. **Atualizar o Jira**: mover a issue para "Em revisão" (ou "Concluído", se não existir essa coluna) e comentar na issue com o link do PR.
9. **Responder** com o link do PR e um resumo curto.

## Regras
- Nunca dar commit direto na `main`.
- Nunca fazer merge do PR sozinho; quem aprova é a usuária.
- Um PR por issue.