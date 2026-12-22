# MercadON — Regras de negócio

> **Decisões vigentes do MVP** · Consolidação: **27/10/2026** · Idioma: pt-BR
> Fonte de verdade para comportamento esperado; **não é declaração de que tudo já está implementado**.

## Índice

| Documento                                                              | Assunto                                                            |
| ---------------------------------------------------------------------- | ------------------------------------------------------------------ |
| [01 — Princípios e dados](01-principios-e-dados.md)                    | Fundamentos, entidades e integridade                               |
| [02 — Produtos](02-produtos.md)                                        | Cadastro, comercialização, proteção histórica e exclusão           |
| [03 — Mercados, categorias e busca](03-mercados-categorias-e-busca.md) | Catálogo auxiliar, busca e filtros                                 |
| [04 — Ciclo da compra](04-ciclo-da-compra.md)                          | Início, rascunho, retomada, finalização e descarte                 |
| [05 — Itens, quantidades e preços](05-itens-e-precos.md)               | Inclusão, cálculo, comparação e carrinho                           |
| [06 — Compras concluídas](06-compras-concluidas.md)                    | Listagem, correção, exclusão e histórico de gastos                 |
| [07 — Experiência MVP](07-experiencia-mvp.md)                          | Padrões de interação já acordados                                  |
| [08 — Pendências e divergências](08-pendencias-e-divergencias.md)      | Pontos técnicos ainda não alinhados ao código e decisões em aberto |
| [09 — Análises e indicadores](09-analises.md)                          | Períodos, agregações, preços, rankings e estados analíticos        |
| [10 — Listas de compras](10-listas-de-compras.md)                      | Planejamento, estimativas, vínculo e progresso durante a compra    |

## Como ler

- **RN-*** = regra de negócio aprovada ou expressa nos requisitos aceitos do projeto.
- **UX-*** = decisão de experiência aprovada para o MVP.
- **PEND-*** = definição que **não deve ser presumida**; depende de decisão ou reconciliação técnica.
- Regras novas e explícitas decididas pelo Product Owner **substituem** propostas anteriores e trechos desatualizados de issues ou código. Ao implementá-las, atualizar documentação, domínio, validações e testes juntos.
- As issues do GitHub descrevem o escopo; os arquivos de código mostram o estado da implementação, não necessariamente o comportamento já decidido.

## Alcance e fontes

- **M1 / M2:** catálogo pessoal de produtos, mercados e dados auxiliares.
- **M3:** registrar, operar, persistir e consultar compras, com comparação de preços.
- **M4:** Home mensal, gastos por categoria, ranking de produtos, variações e histórico analítico de preços.
- **M5:** listas pré-planejadas, estimativas, progresso durante a compra e entradas numéricas mascaradas.
- **Fora do escopo atual:** sincronização online obrigatória, gerenciamento livre de categorias ou unidades, filtro por categoria no carrinho.

Referências principais: [issues do projeto](https://github.com/Maurrici/MercadON/issues), [Milestone 3](https://github.com/Maurrici/MercadON/milestone/3), [`src/domain/DOMAIN.md`](https://github.com/Maurrici/MercadON/blob/main/src/domain/DOMAIN.md) e [Figma — MercadON Mobile UI/UX](https://www.figma.com/design/aisX81ictadvWuASkD00H5/MercadON-%E2%80%94-Mobile-UI-UX).

## Manutenção

1. Registrar a decisão no documento do domínio correspondente, com identificador `RN-*` estável.
2. Em caso de substituição, modificar o texto vigente e registrar a mudança na seção **Histórico de decisões** abaixo; não deixar duas regras conflitantes.
3. Colocar dúvidas técnicas e definições ainda não resolvidas em [08 — Pendências](08-pendencias-e-divergencias.md), **não** misturá-las às regras aprovadas.
4. Referenciar o documento no Pull Request que implementar ou alterar a regra.

Os planos executáveis estão em [Milestone 3](../planejamento/milestone-03.md) e [Milestone 4](../planejamento/milestone-04.md).

### Histórico de decisões

| Data       | Decisão                                                                                                                                                                                                                 |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 22/10/2026 | Primeira consolidação de regras das milestones 1–3 e das decisões do Product Owner.                                                                                                                                     |
| 22/10/2026 | Proteção definitiva de comercialização/medidas em produtos com compras concluídas; alternativa é criar novo produto. Descartadas propostas anteriores de converter, apagar ou versionar históricos ao editar o produto. |
| 23/10/2026 | Mercado passou a ser obrigatório em toda compra; removida a opção “Sem mercado”. Para produtos fixos, o preço informado na compra é o preço por unidade comercial.                                                      |
| 23/10/2026 | Aprovados o bloqueio estrutural de produto presente em `DRAFT`, o bloqueio da remoção do último item concluído e o uso dos nomes cadastrais atuais no histórico.                                                        |
| 27/10/2026 | Aprovados data civil sem conversão posterior de fuso, limites de comparação mensal, estados de base zero, categoria atual nas análises e mercado obrigatório no histórico.                                              |
| 21/12/2026 | Listas pré-definidas passaram ao escopo. A preparação da compra voltou a aceitar `Sem mercado`; lista é opcional e não insere itens automaticamente no carrinho.                                                        |
