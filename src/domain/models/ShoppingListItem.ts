import type { MeasurementUnit } from '@/domain/enums/MeasurementUnit';
import type { ProductCommercializationType } from '@/domain/enums/ProductCommercializationType';
import type { ISODateTime, UUID } from '@/domain/types';

export type ShoppingListItem = {
  id: UUID;
  shoppingListId: UUID;
  productId: UUID;
  commercializationType: ProductCommercializationType;
  quantityMilli: number;
  quantityUnit: MeasurementUnit;
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
};
