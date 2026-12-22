import type { Purchase } from '@/domain/models/Purchase';
import { toLocalISODate } from '@/domain/date';
import type { PurchaseItem } from '@/domain/models/PurchaseItem';
import type { MarketRepository } from '@/domain/repositories/market.repository';
import type { ProductRepository } from '@/domain/repositories/product.repository';
import type { PurchaseItemRepository } from '@/domain/repositories/purchase-item.repository';
import type { PurchaseRepository } from '@/domain/repositories/purchase.repository';
import type { ShoppingListRepository } from '@/domain/repositories/shopping-list.repository';
import type { ISODateTime, UUID } from '@/domain/types';

type DraftPurchase = Extract<Purchase, { status: 'DRAFT' }>;
type CompletedPurchase = Extract<Purchase, { status: 'COMPLETED' }>;

export type PurchaseDraftDetails = {
  purchase: DraftPurchase;
  items: PurchaseItem[];
  totalPriceCents: number;
};

export type PurchaseTransactionRepositories = {
  markets: MarketRepository;
  products: ProductRepository;
  purchases: PurchaseRepository;
  purchaseItems: PurchaseItemRepository;
  shoppingLists: ShoppingListRepository;
};

export type PurchaseTransactionRunner = <Result>(
  operation: (repositories: PurchaseTransactionRepositories) => Promise<Result>,
) => Promise<Result>;

export class PurchaseMarketUnavailableError extends Error {
  constructor() {
    super('Selecione um mercado ativo para iniciar a compra.');
  }
}

export type PurchaseService = {
  getDraft(): Promise<PurchaseDraftDetails | null>;
  startDraft(marketId: UUID | null, shoppingListId?: UUID | null): Promise<PurchaseDraftDetails>;
  changeDraftMarket(purchaseId: UUID, marketId: UUID | null): Promise<PurchaseDraftDetails>;
  changeDraftShoppingList(
    purchaseId: UUID,
    shoppingListId: UUID | null,
  ): Promise<PurchaseDraftDetails>;
  discardDraft(purchaseId: UUID): Promise<void>;
  completeDraft(purchaseId: UUID): Promise<CompletedPurchase>;
};

type PurchaseServiceDependencies = {
  purchases: PurchaseRepository;
  purchaseItems: PurchaseItemRepository;
  runInTransaction: PurchaseTransactionRunner;
  createId: () => UUID;
  now?: () => ISODateTime;
  today?: () => ReturnType<typeof toLocalISODate>;
};

export function createPurchaseService({
  purchases,
  purchaseItems,
  runInTransaction,
  createId,
  now = () => new Date().toISOString(),
  today = () => toLocalISODate(),
}: PurchaseServiceDependencies): PurchaseService {
  return {
    async getDraft() {
      const draft = await purchases.findActiveDraft();
      return draft ? loadDraftDetails(draft, purchaseItems) : null;
    },

    startDraft(marketId, shoppingListId = null) {
      return runInTransaction(async (repositories) => {
        const existing = await repositories.purchases.findActiveDraft();
        if (existing) return loadDraftDetails(existing, repositories.purchaseItems);

        await requireActiveMarket(repositories.markets, marketId);
        await requireActiveShoppingList(repositories.shoppingLists, shoppingListId);
        const timestamp = now();
        const draft = await repositories.purchases.createDraft({
          id: createId(),
          marketId,
          shoppingListId,
          createdAt: timestamp,
          updatedAt: timestamp,
        });

        return loadDraftDetails(draft, repositories.purchaseItems);
      });
    },

    changeDraftMarket(purchaseId, marketId) {
      return runInTransaction(async (repositories) => {
        await requireActiveMarket(repositories.markets, marketId);
        const current = await requireDraft(repositories.purchases, purchaseId);
        const draft = await repositories.purchases.updateDraftContext(
          purchaseId,
          marketId,
          current.shoppingListId,
          now(),
        );
        return loadDraftDetails(draft, repositories.purchaseItems);
      });
    },

    changeDraftShoppingList(purchaseId, shoppingListId) {
      return runInTransaction(async (repositories) => {
        await requireActiveShoppingList(repositories.shoppingLists, shoppingListId);
        const current = await requireDraft(repositories.purchases, purchaseId);
        const draft = await repositories.purchases.updateDraftContext(
          purchaseId,
          current.marketId,
          shoppingListId,
          now(),
        );
        return loadDraftDetails(draft, repositories.purchaseItems);
      });
    },

    discardDraft(purchaseId) {
      return runInTransaction(async (repositories) => {
        const timestamp = now();
        await repositories.purchaseItems.softDeleteActiveByPurchaseId(purchaseId, timestamp);
        await repositories.purchases.softDeleteDraft(purchaseId, timestamp);
      });
    },

    completeDraft(purchaseId) {
      return runInTransaction(async (repositories) => {
        const timestamp = now();
        const purchase = await repositories.purchases.completeDraft(purchaseId, today(), timestamp);

        if (purchase.status !== 'COMPLETED') {
          throw new Error('A compra não foi concluída corretamente.');
        }

        return purchase;
      });
    },
  };
}

async function requireActiveMarket(
  markets: MarketRepository,
  marketId: UUID | null,
): Promise<void> {
  if (marketId === null) return;
  const market = await markets.findById(marketId);
  if (!market || market.deletedAt !== null) throw new PurchaseMarketUnavailableError();
}

async function requireActiveShoppingList(
  lists: ShoppingListRepository,
  shoppingListId: UUID | null,
): Promise<void> {
  if (shoppingListId === null) return;
  const list = await lists.findById(shoppingListId);
  if (!list || list.deletedAt !== null) throw new Error('Lista de compras não encontrada.');
}

async function requireDraft(
  purchases: PurchaseRepository,
  purchaseId: UUID,
): Promise<DraftPurchase> {
  const purchase = await purchases.findById(purchaseId);
  if (!purchase || purchase.status !== 'DRAFT' || purchase.deletedAt !== null) {
    throw new Error('Rascunho não encontrado.');
  }
  return purchase;
}

async function loadDraftDetails(
  purchase: Purchase,
  items: PurchaseItemRepository,
): Promise<PurchaseDraftDetails> {
  if (purchase.status !== 'DRAFT') throw new Error('A compra informada não é um rascunho.');

  const purchaseItems = await items.listActiveByPurchaseId(purchase.id);
  return {
    purchase,
    items: purchaseItems,
    totalPriceCents: purchaseItems.reduce((total, item) => total + item.totalPriceCents, 0),
  };
}
