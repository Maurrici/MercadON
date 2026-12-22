import type { Product } from '@/domain/models/Product';
import type { ShoppingList } from '@/domain/models/ShoppingList';
import type { ShoppingListItem } from '@/domain/models/ShoppingListItem';
import type {
  SaveShoppingListItemRecord,
  SaveShoppingListRecord,
  ShoppingListItemRepository,
  ShoppingListRepository,
} from '@/domain/repositories/shopping-list.repository';
import type { ISODateTime, UUID } from '@/domain/types';
import {
  createShoppingListService,
  ShoppingListValidationError,
} from '@/services/shopping-list.service';
import { describe, expect, it } from '@jest/globals';
import { InMemoryProductRepository } from '../helpers/in-memory-product.repository';
import {
  InMemoryPurchaseItemRepository,
  InMemoryPurchaseRepository,
} from '../helpers/in-memory-purchase.repositories';

const NOW = '2026-12-21T12:00:00.000Z';

const FIXED: Product = {
  id: 'coffee',
  name: 'Café',
  brand: null,
  categoryId: null,
  commercializationType: 'FIXED',
  packageQuantityMilli: 500_000,
  packageUnit: 'G',
  createdAt: NOW,
  updatedAt: NOW,
  deletedAt: null,
};
const VARIABLE: Product = {
  id: 'cheese',
  name: 'Queijo',
  brand: null,
  categoryId: null,
  commercializationType: 'VARIABLE',
  packageQuantityMilli: null,
  packageUnit: 'G',
  createdAt: NOW,
  updatedAt: NOW,
  deletedAt: null,
};
const OUTSIDE: Product = {
  ...FIXED,
  id: 'soap',
  name: 'Sabão',
  packageQuantityMilli: 1000,
  packageUnit: 'G',
};

async function createHarness() {
  const lists = new MemoryLists();
  const products = new InMemoryProductRepository();
  const listItems = new MemoryListItems(products);
  const purchaseItems = new InMemoryPurchaseItemRepository();
  const purchases = new InMemoryPurchaseRepository();
  let sequence = 0;
  await products.create(FIXED);
  await products.create(VARIABLE);
  await products.create(OUTSIDE);
  const service = createShoppingListService({
    lists,
    listItems,
    products,
    purchases,
    purchaseItems,
    createId: () => `id-${++sequence}`,
    now: () => NOW,
  });
  return { service, lists, listItems, purchaseItems, purchases };
}

describe('ShoppingListService', () => {
  it('exige nome e atualiza a quantidade quando o produto já existe', async () => {
    const { service } = await createHarness();
    await expect(service.create('   ')).rejects.toBeInstanceOf(ShoppingListValidationError);
    const list = await service.create(' Mensal ');

    const first = await service.saveItem(list.id, FIXED.id, '2');
    const updated = await service.saveItem(list.id, FIXED.id, '4');

    expect(updated.id).toBe(first.id);
    expect(updated.quantityMilli).toBe(4000);
    await expect(service.getDetails(list.id)).resolves.toEqual(
      expect.objectContaining({ items: [expect.objectContaining({ productId: FIXED.id })] }),
    );
  });

  it('calcula estimativa completa para FIXED e conversão equivalente de KG para G', async () => {
    const { service, purchaseItems } = await createHarness();
    const list = await service.create('Feira');
    await service.saveItem(list.id, FIXED.id, '2');
    await service.saveItem(list.id, VARIABLE.id, '500');
    purchaseItems.addHistoricalItem({
      id: 'history-fixed',
      purchaseId: 'old',
      productId: FIXED.id,
      commercializationType: 'FIXED',
      quantityMilli: 1000,
      quantityUnit: 'UNIT',
      unitPriceCents: 1200,
      totalPriceCents: 1200,
      createdAt: NOW,
      updatedAt: NOW,
      deletedAt: null,
      purchasedAt: '2026-12-20',
    });
    purchaseItems.addHistoricalItem({
      id: 'history-variable',
      purchaseId: 'old',
      productId: VARIABLE.id,
      commercializationType: 'VARIABLE',
      quantityMilli: 1000,
      quantityUnit: 'KG',
      unitPriceCents: null,
      totalPriceCents: 4000,
      createdAt: NOW,
      updatedAt: NOW,
      deletedAt: null,
      purchasedAt: '2026-12-20',
    });

    const details = await service.getDetails(list.id);

    expect(details?.estimateStatus).toBe('complete');
    expect(details?.estimatedTotalCents).toBe(4400);
    expect(details?.items.find((item) => item.productId === VARIABLE.id)?.estimatedPriceCents).toBe(
      2000,
    );
  });

  it('marca estimativa parcial sem transformar ausência de histórico em zero', async () => {
    const { service, purchaseItems } = await createHarness();
    const list = await service.create('Mensal');
    await service.saveItem(list.id, FIXED.id, '1');
    await service.saveItem(list.id, VARIABLE.id, '250');
    purchaseItems.addHistoricalItem({
      id: 'history',
      purchaseId: 'old',
      productId: FIXED.id,
      commercializationType: 'FIXED',
      quantityMilli: 1000,
      quantityUnit: 'UNIT',
      unitPriceCents: 1000,
      totalPriceCents: 1000,
      createdAt: NOW,
      updatedAt: NOW,
      deletedAt: null,
      purchasedAt: '2026-12-20',
    });

    const details = await service.getDetails(list.id);
    expect(details?.estimateStatus).toBe('partial');
    expect(details?.estimatedTotalCents).toBe(1000);
    expect(
      details?.items.find((item) => item.productId === VARIABLE.id)?.estimatedPriceCents,
    ).toBeNull();
  });

  it('separa progresso, gasto planejado, projeção e total geral do carrinho', async () => {
    const { service, purchaseItems, purchases } = await createHarness();
    const list = await service.create('Semanal');
    await service.saveItem(list.id, FIXED.id, '2');
    purchaseItems.addHistoricalItem({
      id: 'history',
      purchaseId: 'old',
      productId: FIXED.id,
      commercializationType: 'FIXED',
      quantityMilli: 1000,
      quantityUnit: 'UNIT',
      unitPriceCents: 1000,
      totalPriceCents: 1000,
      createdAt: NOW,
      updatedAt: NOW,
      deletedAt: null,
      purchasedAt: '2026-12-20',
    });
    await purchases.createDraft({
      id: 'draft',
      marketId: null,
      shoppingListId: list.id,
      createdAt: NOW,
      updatedAt: NOW,
    });
    await purchaseItems.create({
      id: 'cart-coffee',
      purchaseId: 'draft',
      productId: FIXED.id,
      commercializationType: 'FIXED',
      quantityMilli: 1000,
      quantityUnit: 'UNIT',
      unitPriceCents: 1100,
      totalPriceCents: 1100,
      createdAt: NOW,
      updatedAt: NOW,
    });
    await purchaseItems.create({
      id: 'cart-soap',
      purchaseId: 'draft',
      productId: OUTSIDE.id,
      commercializationType: 'FIXED',
      quantityMilli: 1000,
      quantityUnit: 'UNIT',
      unitPriceCents: 500,
      totalPriceCents: 500,
      createdAt: NOW,
      updatedAt: NOW,
    });

    const progress = await service.getPurchaseProgress('draft');

    expect(progress?.items[0]).toEqual(
      expect.objectContaining({ status: 'partial', remainingQuantityMilli: 1000 }),
    );
    expect(progress).toEqual(
      expect.objectContaining({
        remainingEstimateCents: 1000,
        actualPlannedItemsCents: 1100,
        projectedListTotalCents: 2100,
        cartTotalCents: 1600,
        isProjectionPartial: false,
      }),
    );
  });
});

class MemoryLists implements ShoppingListRepository {
  readonly values: ShoppingList[] = [];
  async listActive() {
    return this.values.filter((item) => !item.deletedAt).map((item) => ({ ...item, itemCount: 0 }));
  }
  async findById(id: UUID) {
    return this.values.find((item) => item.id === id) ?? null;
  }
  async create(input: SaveShoppingListRecord) {
    const value = { ...input, deletedAt: null };
    this.values.push(value);
    return { ...value };
  }
  async rename(id: UUID, name: string, updatedAt: ISODateTime) {
    const value = this.values.find((item) => item.id === id && !item.deletedAt);
    if (!value) throw new Error();
    value.name = name;
    value.updatedAt = updatedAt;
    return { ...value };
  }
  async softDelete(id: UUID, deletedAt: ISODateTime) {
    const value = this.values.find((item) => item.id === id && !item.deletedAt);
    if (!value) throw new Error();
    value.deletedAt = deletedAt;
  }
}

class MemoryListItems implements ShoppingListItemRepository {
  readonly values: ShoppingListItem[] = [];
  constructor(private readonly products: InMemoryProductRepository) {}
  async listByShoppingListId(id: UUID) {
    return Promise.all(
      this.values
        .filter((item) => item.shoppingListId === id)
        .map(async (item) => ({
          ...item,
          product: await this.products.findListItemById(item.productId),
        })),
    );
  }
  async findById(id: UUID) {
    return this.values.find((item) => item.id === id) ?? null;
  }
  async findByProduct(listId: UUID, productId: UUID) {
    return (
      this.values.find((item) => item.shoppingListId === listId && item.productId === productId) ??
      null
    );
  }
  async create(input: SaveShoppingListItemRecord) {
    this.values.push({ ...input });
    return { ...input };
  }
  async update(
    id: UUID,
    quantityMilli: number,
    quantityUnit: ShoppingListItem['quantityUnit'],
    commercializationType: ShoppingListItem['commercializationType'],
    updatedAt: ISODateTime,
  ) {
    const value = this.values.find((item) => item.id === id);
    if (!value) throw new Error();
    Object.assign(value, { quantityMilli, quantityUnit, commercializationType, updatedAt });
    return { ...value };
  }
  async delete(id: UUID) {
    const index = this.values.findIndex((item) => item.id === id);
    if (index < 0) throw new Error();
    this.values.splice(index, 1);
  }
}
