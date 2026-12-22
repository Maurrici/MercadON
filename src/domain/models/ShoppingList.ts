import type { ISODateTime, UUID } from '@/domain/types';

export type ShoppingList = {
  id: UUID;
  name: string;
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
  deletedAt: ISODateTime | null;
};
