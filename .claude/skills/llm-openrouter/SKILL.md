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
from typing import Literal, Optional
from dotenv import load_dotenv
from litellm import completion
from pydantic import BaseModel

load_dotenv()

MODELO = "openrouter/openai/gpt-oss-120b"
PROVEDOR = {"provider": {"order": ["cerebras"], "allow_fallbacks": False}}


class Acao(BaseModel):
    tipo: Literal["criar_card", "mover_card", "editar_card", "excluir_card"]
    card_id: Optional[str] = None
    titulo: Optional[str] = None
    coluna: Optional[str] = None
    prioridade: Optional[Literal["baixa", "media", "alta"]] = None


class RespostaChat(BaseModel):
    mensagem: str
    acoes: list[Acao]


def chamar_llm(mensagens: list[dict]) -> RespostaChat:
    resposta = completion(
        model=MODELO,
        messages=mensagens,
        response_format=RespostaChat,
        extra_body=PROVEDOR,
    )
    return RespostaChat.model_validate_json(resposta.choices[0].message.content)
```

## Regras

- O prompt de sistema descreve o app, as colunas existentes e as regras das ações, e inclui o estado atual do quadro em JSON
- Só gerar ações para cards e colunas que existem no estado recebido (exceto `criar_card`)
- Uma chamada por mensagem, sem streaming
- Tratar erros (sem chave, timeout, JSON inválido) e devolver uma mensagem amigável em português, sem quebrar o chat
- Nos testes, sempre fazer mock de `completion`. Nunca chamar a API de verdade em teste