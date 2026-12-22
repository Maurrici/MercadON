# Listas de compras

## Modelo

- Uma lista possui nome obrigatório e produtos do catálogo local.
- Um produto aparece no máximo uma vez na mesma lista; uma nova seleção atualiza a quantidade planejada.
- Produtos `FIXED` usam quantidade inteira de unidades comerciais.
- Produtos `VARIABLE` usam medida decimal na unidade cadastrada e aceitam equivalências `g/kg` e `ml/L` nos cálculos.
- A lista é reutilizável e não é alterada ao concluir ou descartar uma compra.

## Estimativa

- A referência é a ocorrência mais recente do produto em uma compra concluída e não excluída.
- Produtos fixos usam o último preço por unidade comercial.
- Produtos variáveis usam uma razão entre preço total e quantidade equivalente, com cálculo inteiro e arredondamento apenas no resultado em centavos.
- Ausência de histórico é exibida como `Sem referência de preço`.
- O total soma apenas itens estimáveis e recebe o rótulo `Estimativa parcial` quando falta referência.

## Uso durante a compra

- A preparação aceita mercado ou `Sem mercado` e uma lista opcional.
- Selecionar uma lista não adiciona itens ao carrinho.
- Produtos planejados são priorizados no seletor, mas o catálogo completo continua disponível.
- O progresso é calculado por `productId` e pertence somente ao rascunho.
- Estados: `pendente`, `parcial` e `atendido`.
- A consulta separa estimativa restante, gasto real dos produtos planejados, projeção da lista e total completo do carrinho.

## Entrada numérica

- Preços recebem apenas dígitos e são apresentados como moeda brasileira com duas casas.
- Quantidades variáveis recebem apenas dígitos e são apresentadas com duas casas; quantidades fixas permanecem inteiras.
- Valores persistidos anteriormente com três casas são mantidos quando o campo não é alterado e recebem orientação explícita antes de uma nova edição.
