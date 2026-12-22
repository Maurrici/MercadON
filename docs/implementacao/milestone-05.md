# Milestone 5 — implementação

## Escopo entregue

- Migration `008` com `shopping_lists`, `shopping_list_items`, vínculo opcional em `purchases` e suporte a compras sem mercado.
- Repository e service próprios para CRUD, estimativas e progresso.
- Telas de listagem e detalhe das listas, com cadastro contextual pelo catálogo.
- Seleção opcional de lista na preparação da compra.
- Priorização dos produtos planejados no fluxo de inclusão.
- Tela de progresso acessada pelo ícone de lista na compra.
- Máscaras reutilizáveis para moeda, medidas decimais e quantidades inteiras.
- Testes de migration, máscaras, estimativas, conversão de unidades e projeção durante a compra.

## Precisão

Valores monetários permanecem em centavos. Proporções de produtos variáveis usam `BigInt`, unidades convertidas para uma base equivalente e arredondamento inteiro no resultado final.

## Desacoplamento

As telas recebem dados calculados pelo `ShoppingListService`. Nenhuma query SQL ou regra de estimativa foi colocada em componentes de apresentação.
