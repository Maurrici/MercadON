import type { Product } from '@/domain/models/Product';
import type { ShoppingList } from '@/domain/models/ShoppingList';
import type { ShoppingListItem } from '@/domain/models/ShoppingListItem';
import type {
  SaveShoppingListItemRecord,
  SaveShoppingListRecord,
  ShoppingListItemRepository,
  ShoppingListRepository,
  ShoppingListSummary,
} from '@/domain/repositories/shopping-list.repository';
import type { SQLiteDatabase } from 'expo-sqlite';

type ShoppingListRow = {
  id: string;
  name: string;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  item_count?: number;
};

type ShoppingListItemRow = {
  id: string;
  shopping_list_id: string;
  product_id: string;
  commercialization_type: ShoppingListItem['commercializationType'];
  quantity_milli: number;
  quantity_unit: ShoppingListItem['quantityUnit'];
  created_at: string;
  updated_at: string;
  product_name?: string | null;
  product_brand?: string | null;
  product_category_id?: string | null;
  product_category_name?: string | null;
  product_commercialization_type?: Product['commercializationType'] | null;
  product_package_quantity_milli?: number | null;
  product_package_unit?: Product['packageUnit'];
  product_created_at?: string | null;
  product_updated_at?: string | null;
  product_deleted_at?: string | null;
};

function mapList(row: ShoppingListRow): ShoppingList {
  return {
    id: row.id,
    name: row.name,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at,
  };
}

function mapItem(row: ShoppingListItemRow): ShoppingListItem {
  return {
    id: row.id,
    shoppingListId: row.shopping_list_id,
    productId: row.product_id,
    commercializationType: row.commercialization_type,
    quantityMilli: row.quantity_milli,
    quantityUnit: row.quantity_unit,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function createShoppingListRepository(db: SQLiteDatabase): ShoppingListRepository {
  return {
    async listActive(): Promise<ShoppingListSummary[]> {
      const rows = await db.getAllAsync<ShoppingListRow>(shoppingListSQL.listActive);
      return rows.map((row) => ({ ...mapList(row), itemCount: row.item_count ?? 0 }));
    },

    async findById(id): Promise<ShoppingList | null> {
      const row = await db.getFirstAsync<ShoppingListRow>(shoppingListSQL.findById, [id]);
      return row ? mapList(row) : null;
    },

    async create(input: SaveShoppingListRecord): Promise<ShoppingList> {
      await db.runAsync(shoppingListSQL.create, {
        $id: input.id,
        $name: input.name,
        $createdAt: input.createdAt,
        $updatedAt: input.updatedAt,
      });
      return { ...input, deletedAt: null };
    },

    async rename(id, name, updatedAt): Promise<ShoppingList> {
      const result = await db.runAsync(shoppingListSQL.rename, [name, updatedAt, id]);
      if (result.changes !== 1) throw new Error('Lista não encontrada para edição.');
      const row = await db.getFirstAsync<ShoppingListRow>(shoppingListSQL.findById, [id]);
      if (!row) throw new Error('Lista alterada não foi encontrada.');
      return mapList(row);
    },

    async softDelete(id, deletedAt): Promise<void> {
      const result = await db.runAsync(shoppingListSQL.softDelete, [deletedAt, deletedAt, id]);
      if (result.changes !== 1) throw new Error('Lista não encontrada para exclusão.');
    },
  };
}

export function createShoppingListItemRepository(db: SQLiteDatabase): ShoppingListItemRepository {
  return {
    async listByShoppingListId(shoppingListId) {
      const rows = await db.getAllAsync<ShoppingListItemRow>(shoppingListItemSQL.listByList, [
        shoppingListId,
      ]);
      return rows.map((row) => ({
        ...mapItem(row),
        product:
          row.product_name === null || row.product_name === undefined
            ? null
            : {
                id: row.product_id,
                name: row.product_name,
                brand: row.product_brand ?? null,
                categoryId: row.product_category_id ?? null,
                categoryName: row.product_category_name ?? null,
                commercializationType:
                  row.product_commercialization_type ?? row.commercialization_type,
                packageQuantityMilli: row.product_package_quantity_milli ?? null,
                packageUnit: row.product_package_unit ?? null,
                createdAt: row.product_created_at ?? row.created_at,
                updatedAt: row.product_updated_at ?? row.updated_at,
                deletedAt: row.product_deleted_at ?? null,
              },
      }));
    },

    async findById(id): Promise<ShoppingListItem | null> {
      const row = await db.getFirstAsync<ShoppingListItemRow>(shoppingListItemSQL.findById, [id]);
      return row ? mapItem(row) : null;
    },

    async findByProduct(shoppingListId, productId): Promise<ShoppingListItem | null> {
      const row = await db.getFirstAsync<ShoppingListItemRow>(shoppingListItemSQL.findByProduct, [
        shoppingListId,
        productId,
      ]);
      return row ? mapItem(row) : null;
    },

    async create(input: SaveShoppingListItemRecord): Promise<ShoppingListItem> {
      await db.runAsync(shoppingListItemSQL.create, {
        $id: input.id,
        $shoppingListId: input.shoppingListId,
        $productId: input.productId,
        $commercializationType: input.commercializationType,
        $quantityMilli: input.quantityMilli,
        $quantityUnit: input.quantityUnit,
        $createdAt: input.createdAt,
        $updatedAt: input.updatedAt,
      });
      return input;
    },

    async update(id, quantityMilli, quantityUnit, commercializationType, updatedAt) {
      const result = await db.runAsync(shoppingListItemSQL.update, [
        quantityMilli,
        quantityUnit,
        commercializationType,
        updatedAt,
        id,
      ]);
      if (result.changes !== 1) throw new Error('Item da lista não encontrado para edição.');
      const row = await db.getFirstAsync<ShoppingListItemRow>(shoppingListItemSQL.findById, [id]);
      if (!row) throw new Error('Item da lista alterado não foi encontrado.');
      return mapItem(row);
    },

    async delete(id): Promise<void> {
      const result = await db.runAsync(shoppingListItemSQL.delete, [id]);
      if (result.changes !== 1) throw new Error('Item da lista não encontrado para remoção.');
    },
  };
}

const shoppingListSQL = {
  listActive: `
    SELECT sl.id, sl.name, sl.created_at, sl.updated_at, sl.deleted_at,
           COUNT(sli.id) AS item_count
    FROM shopping_lists sl
    LEFT JOIN shopping_list_items sli ON sli.shopping_list_id = sl.id
    WHERE sl.deleted_at IS NULL
    GROUP BY sl.id
    ORDER BY sl.updated_at DESC, sl.id DESC;
  `,
  findById: `
    SELECT id, name, created_at, updated_at, deleted_at
    FROM shopping_lists
    WHERE id = ?
    LIMIT 1;
  `,
  create: `
    INSERT INTO shopping_lists (id, name, created_at, updated_at, deleted_at)
    VALUES ($id, $name, $createdAt, $updatedAt, NULL);
  `,
  rename: `
    UPDATE shopping_lists SET name = ?, updated_at = ?
    WHERE id = ? AND deleted_at IS NULL;
  `,
  softDelete: `
    UPDATE shopping_lists SET deleted_at = ?, updated_at = ?
    WHERE id = ? AND deleted_at IS NULL;
  `,
};

const itemColumns = `
  id, shopping_list_id, product_id, commercialization_type,
  quantity_milli, quantity_unit, created_at, updated_at
`;

const shoppingListItemSQL = {
  listByList: `
    SELECT sli.id, sli.shopping_list_id, sli.product_id, sli.commercialization_type,
           sli.quantity_milli, sli.quantity_unit, sli.created_at, sli.updated_at,
           p.name AS product_name, p.brand AS product_brand,
           p.category_id AS product_category_id, c.name AS product_category_name,
           p.commercialization_type AS product_commercialization_type,
           p.package_quantity_milli AS product_package_quantity_milli,
           p.package_unit AS product_package_unit,
           p.created_at AS product_created_at, p.updated_at AS product_updated_at,
           p.deleted_at AS product_deleted_at
    FROM shopping_list_items sli
    LEFT JOIN products p ON p.id = sli.product_id
    LEFT JOIN categories c ON c.id = p.category_id
    WHERE sli.shopping_list_id = ?
    ORDER BY sli.created_at DESC, sli.id DESC;
  `,
  findById: `SELECT ${itemColumns} FROM shopping_list_items WHERE id = ? LIMIT 1;`,
  findByProduct: `
    SELECT ${itemColumns} FROM shopping_list_items
    WHERE shopping_list_id = ? AND product_id = ? LIMIT 1;
  `,
  create: `
    INSERT INTO shopping_list_items (
      id, shopping_list_id, product_id, commercialization_type,
      quantity_milli, quantity_unit, created_at, updated_at
    ) VALUES (
      $id, $shoppingListId, $productId, $commercializationType,
      $quantityMilli, $quantityUnit, $createdAt, $updatedAt
    );
  `,
  update: `
    UPDATE shopping_list_items
    SET quantity_milli = ?, quantity_unit = ?, commercialization_type = ?, updated_at = ?
    WHERE id = ?;
  `,
  delete: `DELETE FROM shopping_list_items WHERE id = ?;`,
};
