import type { ShoppingList } from '@/domain/models/ShoppingList';
import type { ShoppingListItem } from '@/domain/models/ShoppingListItem';
import type { ProductListItem } from '@/domain/repositories/product.repository';
import type { ISODateTime, UUID } from '@/domain/types';

export type ShoppingListSummary = ShoppingList & { itemCount: number };

export type ShoppingListItemDetails = ShoppingListItem & {
  product: ProductListItem | null;
};

export type SaveShoppingListRecord = {
  id: UUID;
  name: string;
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
};

export type SaveShoppingListItemRecord = Omit<ShoppingListItem, 'createdAt' | 'updatedAt'> & {
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
};

export type ShoppingListRepository = {
  listActive(): Promise<ShoppingListSummary[]>;
  findById(id: UUID): Promise<ShoppingList | null>;
  create(input: SaveShoppingListRecord): Promise<ShoppingList>;
  rename(id: UUID, name: string, updatedAt: ISODateTime): Promise<ShoppingList>;
  softDelete(id: UUID, deletedAt: ISODateTime): Promise<void>;
};

export type ShoppingListItemRepository = {
  listByShoppingListId(shoppingListId: UUID): Promise<ShoppingListItemDetails[]>;
  findById(id: UUID): Promise<ShoppingListItem | null>;
  findByProduct(shoppingListId: UUID, productId: UUID): Promise<ShoppingListItem | null>;
  create(input: SaveShoppingListItemRecord): Promise<ShoppingListItem>;
  update(
    id: UUID,
    quantityMilli: number,
    quantityUnit: ShoppingListItem['quantityUnit'],
    commercializationType: ShoppingListItem['commercializationType'],
    updatedAt: ISODateTime,
  ): Promise<ShoppingListItem>;
  delete(id: UUID): Promise<void>;
};
