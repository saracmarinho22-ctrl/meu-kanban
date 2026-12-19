---
name: llm-openrouter
description: Como chamar LLMs neste projeto — LiteLLM via OpenRouter, modelo gpt-oss-120b na Cerebras, com Structured Outputs em Pydantic. Use sempre que for escrever, alterar ou testar código do backend que chama um modelo de IA.
---

# Chamadas de LLM no Meu Kanban

## Dependências

No diretório `backend/`:
`uv add litellm pydantic python-dotenv`

## Chave

- Ler `OPENROUTER_API_KEY` do arquivo `.env` (com `python-dotenv`)
- O `.env` precisa estar no `.gitignore`; criar um `.env.example` só com o nome da variável
- Nunca escrever a chave no código, em logs ou em mensagens de commit

## Padrão de código

```python
from typing import Literal

from dotenv import load_dotenv
from litellm import completion
from pydantic import BaseModel

load_dotenv()

MODELO = "openrouter/openai/gpt-oss-120b"
PROVEDOR = {"provider": {"order": ["cerebras"], "allow_fallbacks": False}}


class ItemChecklist(BaseModel):
    texto: str
    feito: bool


class Acao(BaseModel):
    tipo: Literal["criar_card", "mover_card", "editar_card", "excluir_card"]
    card_id: str | None = None
    coluna: str | None = None  # id da coluna
    titulo: str | None = None
    descricao: str | None = None
    prioridade: Literal["baixa", "media", "alta"] | None = None
    entrega: str | None = None  # AAAA-MM-DD, conferida no frontend
    checklist: list[ItemChecklist] | None = None  # a lista completa, e não só o que mudou


class RespostaChat(BaseModel):
    mensagem: str
    acoes: list[Acao]


def chamar_llm(mensagens: list[dict]) -> RespostaChat:
    resposta = completion(
        model=MODELO,
        messages=mensagens,
        response_format=RespostaChat,
        extra_body=PROVEDOR,
        max_tokens=8000,
    )
    return RespostaChat.model_validate_json(resposta.choices[0].message.content)
```

## Regras

- O prompt de sistema descreve o app, as colunas existentes e as regras das ações, e inclui o estado atual do quadro em JSON
- Só gerar ações para cards e colunas que existem no estado recebido (exceto `criar_card`)
- Uma chamada por mensagem, sem streaming
- Definir `max_tokens`: sem limite, o OpenRouter reserva créditos para a maior resposta possível e recusa contas com saldo baixo (erro 402)
- O código em uso está em `backend/app/chat.py`. Ao mudar o formato lá, atualize este exemplo
- Tratar erros (sem chave, timeout, JSON inválido) e devolver uma mensagem amigável em português, sem quebrar o chat
- Nos testes, sempre fazer mock de `completion`. Nunca chamar a API de verdade em teste