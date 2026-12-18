# Meu Kanban

Quadro Kanban simples e pessoal, que roda direto no navegador, sem instalação.

## Como usar

Abra o arquivo `index.html` no navegador.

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

## Seus dados

O quadro fica salvo apenas no navegador em que você o usa. Limpar os dados do navegador apaga o quadro: use **Exportar** para guardar uma cópia e **Importar** para restaurá-la.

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
