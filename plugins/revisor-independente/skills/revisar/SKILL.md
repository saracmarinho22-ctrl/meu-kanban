---
name: revisar
description: Revisão independente das mudanças atuais com os subagents revisor-codigo e testador-qa, salvando o resultado em planning/REVIEW.md.
disable-model-invocation: true
---

1. Use o subagent `revisor-codigo` para revisar as mudanças.
2. Se houver mudanças em `frontend/`, use também o subagent `testador-qa`.
3. Salve os dois relatórios em `planning/REVIEW.md` (crie a pasta se não existir), com a data no topo.
4. Mostre um resumo curto e pergunte se a usuária quer que você corrija os problemas.