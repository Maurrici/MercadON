import {
  createShoppingListItemRepository,
  createShoppingListRepository,
} from '@/database/repositories/shopping-list.repository';
import { createProductRepository } from '@/database/repositories/product.repository';
import { createPurchaseItemRepository } from '@/database/repositories/purchase-item.repository';
import { createPurchaseRepository } from '@/database/repositories/purchase.repository';
import { createShoppingListService } from '@/services/shopping-list.service';
import * as Crypto from 'expo-crypto';
import { useSQLiteContext } from 'expo-sqlite';
import { useMemo } from 'react';

export function useShoppingListService() {
  const db = useSQLiteContext();
  return useMemo(
    () =>
      createShoppingListService({
        lists: createShoppingListRepository(db),
        listItems: createShoppingListItemRepository(db),
        products: createProductRepository(db),
        purchases: createPurchaseRepository(db),
        purchaseItems: createPurchaseItemRepository(db),
        createId: Crypto.randomUUID,
      }),
    [db],
  );
}
