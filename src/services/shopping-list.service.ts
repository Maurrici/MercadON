import { areEquivalentUnits, roundedRatio, toBaseQuantityMilli } from '@/domain/measurement';
import type { Product } from '@/domain/models/Product';
import type { PurchaseItem } from '@/domain/models/PurchaseItem';
import type { ShoppingList } from '@/domain/models/ShoppingList';
import type { ShoppingListItem } from '@/domain/models/ShoppingListItem';
import type { ProductRepository } from '@/domain/repositories/product.repository';
import type { PurchaseItemRepository } from '@/domain/repositories/purchase-item.repository';
import type { PurchaseRepository } from '@/domain/repositories/purchase.repository';
import type {
  ShoppingListItemDetails,
  ShoppingListItemRepository,
  ShoppingListRepository,
  ShoppingListSummary,
} from '@/domain/repositories/shopping-list.repository';
import type { ISODateTime, UUID } from '@/domain/types';

export type ShoppingListEstimateItem = ShoppingListItemDetails & {
  estimatedPriceCents: number | null;
};

export type ShoppingListDetails = {
  list: ShoppingList;
  items: ShoppingListEstimateItem[];
  estimatedTotalCents: number;
  estimateStatus: 'complete' | 'partial' | 'unavailable';
};

export type ShoppingListProgressItem = ShoppingListEstimateItem & {
  cartItem: PurchaseItem | null;
  purchasedQuantityMilli: number;
  remainingQuantityMilli: number;
  status: 'pending' | 'partial' | 'fulfilled';
  remainingEstimateCents: number | null;
};

export type ShoppingListProgress = {
  list: ShoppingList;
  items: ShoppingListProgressItem[];
  remainingEstimateCents: number;
  actualPlannedItemsCents: number;
  projectedListTotalCents: number;
  cartTotalCents: number;
  isProjectionPartial: boolean;
};

export class ShoppingListValidationError extends Error {
  constructor(readonly errors: Partial<Record<'name' | 'quantity', string>>) {
    super('Os dados da lista são inválidos.');
  }
}

export type ShoppingListService = {
  list(): Promise<ShoppingListSummary[]>;
  getDetails(id: UUID): Promise<ShoppingListDetails | null>;
  create(name: string): Promise<ShoppingList>;
  rename(id: UUID, name: string): Promise<ShoppingList>;
  delete(id: UUID): Promise<void>;
  saveItem(listId: UUID, productId: UUID, quantity: string): Promise<ShoppingListItem>;
  removeItem(listId: UUID, itemId: UUID): Promise<void>;
  getPurchaseProgress(purchaseId: UUID): Promise<ShoppingListProgress | null>;
};

type Dependencies = {
  lists: ShoppingListRepository;
  listItems: ShoppingListItemRepository;
  products: ProductRepository;
  purchases: PurchaseRepository;
  purchaseItems: PurchaseItemRepository;
  createId: () => UUID;
  now?: () => ISODateTime;
};

export function createShoppingListService({
  lists,
  listItems,
  products,
  purchases,
  purchaseItems,
  createId,
  now = () => new Date().toISOString(),
}: Dependencies): ShoppingListService {
  async function getDetails(id: UUID): Promise<ShoppingListDetails | null> {
    const list = await lists.findById(id);
    if (!list || list.deletedAt !== null) return null;
    const rawItems = await listItems.listByShoppingListId(id);
    const items = await Promise.all(
      rawItems.map(async (item): Promise<ShoppingListEstimateItem> => {
        const history = await purchaseItems.findLatestCompletedByProduct(item.productId);
        return { ...item, estimatedPriceCents: estimateItem(item, history) };
      }),
    );
    const estimatedTotalCents = items.reduce(
      (total, item) => total + (item.estimatedPriceCents ?? 0),
      0,
    );
    const missing = items.filter((item) => item.estimatedPriceCents === null).length;
    return {
      list,
      items,
      estimatedTotalCents,
      estimateStatus:
        items.length === 0 || missing === items.length
          ? 'unavailable'
          : missing > 0
            ? 'partial'
            : 'complete',
    };
  }

  return {
    list: () => lists.listActive(),
    getDetails,

    async create(name) {
      const normalized = normalizeName(name);
      const timestamp = now();
      return lists.create({
        id: createId(),
        name: normalized,
        createdAt: timestamp,
        updatedAt: timestamp,
      });
    },

    async rename(id, name) {
      return lists.rename(id, normalizeName(name), now());
    },

    delete(id) {
      return lists.softDelete(id, now());
    },

    async saveItem(listId, productId, quantity) {
      const [list, product] = await Promise.all([
        lists.findById(listId),
        products.findById(productId),
      ]);
      if (!list || list.deletedAt !== null) throw new Error('Lista não encontrada.');
      if (!product || product.deletedAt !== null) throw new Error('Produto não encontrado.');

      const prepared = preparePlannedQuantity(product, quantity);
      const existing = await listItems.findByProduct(listId, productId);
      const timestamp = now();
      if (existing) {
        return listItems.update(
          existing.id,
          prepared.quantityMilli,
          prepared.quantityUnit,
          product.commercializationType,
          timestamp,
        );
      }
      return listItems.create({
        id: createId(),
        shoppingListId: listId,
        productId,
        commercializationType: product.commercializationType,
        ...prepared,
        createdAt: timestamp,
        updatedAt: timestamp,
      });
    },

    async removeItem(listId, itemId) {
      const item = await listItems.findById(itemId);
      if (!item || item.shoppingListId !== listId)
        throw new Error('Item não encontrado nesta lista.');
      await listItems.delete(itemId);
    },

    async getPurchaseProgress(purchaseId) {
      const purchase = await purchases.findById(purchaseId);
      if (!purchase || purchase.deletedAt !== null || !purchase.shoppingListId) return null;
      const [details, cartItems] = await Promise.all([
        getDetails(purchase.shoppingListId),
        purchaseItems.listActiveByPurchaseId(purchaseId),
      ]);
      if (!details) return null;

      const items = await Promise.all(
        details.items.map(async (item): Promise<ShoppingListProgressItem> => {
          const cartItem =
            cartItems.find((candidate) => candidate.productId === item.productId) ?? null;
          const purchasedQuantityMilli = equivalentQuantityInPlannedUnit(item, cartItem);
          const remainingQuantityMilli = Math.max(0, item.quantityMilli - purchasedQuantityMilli);
          const history =
            remainingQuantityMilli > 0
              ? await purchaseItems.findLatestCompletedByProduct(item.productId, purchaseId)
              : null;
          return {
            ...item,
            cartItem,
            purchasedQuantityMilli,
            remainingQuantityMilli,
            status:
              purchasedQuantityMilli <= 0
                ? 'pending'
                : remainingQuantityMilli > 0
                  ? 'partial'
                  : 'fulfilled',
            remainingEstimateCents:
              remainingQuantityMilli === 0
                ? 0
                : estimateQuantity(item, remainingQuantityMilli, history),
          };
        }),
      );

      const remainingEstimateCents = items.reduce(
        (total, item) => total + (item.remainingEstimateCents ?? 0),
        0,
      );
      const plannedProductIds = new Set(items.map((item) => item.productId));
      const actualPlannedItemsCents = cartItems
        .filter((item) => plannedProductIds.has(item.productId))
        .reduce((total, item) => total + item.totalPriceCents, 0);
      const cartTotalCents = cartItems.reduce((total, item) => total + item.totalPriceCents, 0);
      return {
        list: details.list,
        items,
        remainingEstimateCents,
        actualPlannedItemsCents,
        projectedListTotalCents: actualPlannedItemsCents + remainingEstimateCents,
        cartTotalCents,
        isProjectionPartial: items.some(
          (item) => item.remainingQuantityMilli > 0 && item.remainingEstimateCents === null,
        ),
      };
    },
  };
}

function normalizeName(value: string): string {
  const name = value.trim();
  if (!name) throw new ShoppingListValidationError({ name: 'Informe o nome da lista.' });
  return name;
}

function preparePlannedQuantity(product: Product, input: string) {
  const text = input.trim();
  if (!text) throw new ShoppingListValidationError({ quantity: 'Informe a quantidade.' });

  if (product.commercializationType === 'FIXED') {
    if (!/^\d+$/.test(text)) {
      throw new ShoppingListValidationError({ quantity: 'Informe uma quantidade inteira.' });
    }
    const units = BigInt(text);
    if (units <= 0n)
      throw new ShoppingListValidationError({ quantity: 'Informe um valor maior que zero.' });
    const quantityMilli = units * 1000n;
    if (quantityMilli > BigInt(Number.MAX_SAFE_INTEGER)) {
      throw new ShoppingListValidationError({ quantity: 'Quantidade acima do limite.' });
    }
    return { quantityMilli: Number(quantityMilli), quantityUnit: 'UNIT' as const };
  }

  if (!product.packageUnit || product.packageUnit === 'UNIT') {
    throw new ShoppingListValidationError({ quantity: 'Produto sem unidade variável válida.' });
  }
  const match = /^(\d+)(?:[.,](\d{1,2}))?$/.exec(text);
  if (!match) {
    throw new ShoppingListValidationError({
      quantity: 'Informe uma medida com até duas casas decimais.',
    });
  }
  const quantityMilli = BigInt(match[1]) * 1000n + BigInt((match[2] ?? '').padEnd(2, '0')) * 10n;
  if (quantityMilli <= 0n)
    throw new ShoppingListValidationError({ quantity: 'Informe um valor maior que zero.' });
  if (quantityMilli > BigInt(Number.MAX_SAFE_INTEGER)) {
    throw new ShoppingListValidationError({ quantity: 'Quantidade acima do limite.' });
  }
  return { quantityMilli: Number(quantityMilli), quantityUnit: product.packageUnit };
}

function estimateItem(
  item: Pick<ShoppingListItem, 'commercializationType' | 'quantityMilli' | 'quantityUnit'>,
  history: PurchaseItem | null,
): number | null {
  return estimateQuantity(item, item.quantityMilli, history);
}

function estimateQuantity(
  item: Pick<ShoppingListItem, 'commercializationType' | 'quantityUnit'>,
  quantityMilli: number,
  history: PurchaseItem | null,
): number | null {
  if (!history || history.commercializationType !== item.commercializationType) return null;
  if (item.commercializationType === 'FIXED') {
    if (history.commercializationType !== 'FIXED' || quantityMilli % 1000 !== 0) return null;
    const result = BigInt(history.unitPriceCents) * BigInt(quantityMilli / 1000);
    if (result > BigInt(Number.MAX_SAFE_INTEGER)) throw new Error('Estimativa acima do limite.');
    return Number(result);
  }
  if (history.commercializationType !== 'VARIABLE') return null;
  if (!areEquivalentUnits(item.quantityUnit, history.quantityUnit)) return null;
  return roundedRatio(
    history.totalPriceCents,
    toBaseQuantityMilli(quantityMilli, item.quantityUnit),
    toBaseQuantityMilli(history.quantityMilli, history.quantityUnit),
  );
}

function equivalentQuantityInPlannedUnit(
  planned: Pick<ShoppingListItem, 'commercializationType' | 'quantityUnit'>,
  cartItem: PurchaseItem | null,
): number {
  if (!cartItem || cartItem.commercializationType !== planned.commercializationType) return 0;
  if (!areEquivalentUnits(planned.quantityUnit, cartItem.quantityUnit)) return 0;
  const cartBase = toBaseQuantityMilli(cartItem.quantityMilli, cartItem.quantityUnit);
  const plannedUnitBase = toBaseQuantityMilli(1000, planned.quantityUnit) / 1000n;
  if (cartBase % plannedUnitBase !== 0n) return 0;
  const converted = cartBase / plannedUnitBase;
  return converted > BigInt(Number.MAX_SAFE_INTEGER) ? 0 : Number(converted);
}
