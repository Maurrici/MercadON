import type { SQLiteDatabase } from 'expo-sqlite';

type MigrationConnection = Pick<SQLiteDatabase, 'execAsync'>;

export async function addShoppingLists(db: MigrationConnection): Promise<void> {
  await db.execAsync(`
    CREATE TABLE shopping_lists (
      id TEXT PRIMARY KEY NOT NULL,
      name TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      deleted_at TEXT DEFAULT NULL,

      CHECK (length(trim(name)) > 0),
      CHECK (name = trim(name)),
      CHECK (created_at <> ''),
      CHECK (updated_at <> '')
    );

    CREATE TABLE shopping_list_items (
      id TEXT PRIMARY KEY NOT NULL,
      shopping_list_id TEXT NOT NULL,
      product_id TEXT NOT NULL,
      commercialization_type TEXT NOT NULL,
      quantity_milli INTEGER NOT NULL,
      quantity_unit TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,

      FOREIGN KEY (shopping_list_id)
        REFERENCES shopping_lists(id)
        ON DELETE CASCADE,

      FOREIGN KEY (product_id)
        REFERENCES products(id)
        ON DELETE RESTRICT,

      CHECK (commercialization_type IN ('FIXED', 'VARIABLE')),
      CHECK (typeof(quantity_milli) = 'integer' AND quantity_milli > 0),
      CHECK (quantity_unit IN ('UNIT', 'G', 'KG', 'ML', 'L')),
      CHECK (
        (commercialization_type = 'FIXED' AND quantity_unit = 'UNIT' AND quantity_milli % 1000 = 0)
        OR
        (commercialization_type = 'VARIABLE' AND quantity_unit <> 'UNIT')
      ),
      CHECK (created_at <> ''),
      CHECK (updated_at <> ''),
      UNIQUE (shopping_list_id, product_id)
    );

    CREATE INDEX shopping_lists_active_name
    ON shopping_lists (name COLLATE NOCASE, created_at, id)
    WHERE deleted_at IS NULL;

    CREATE INDEX shopping_list_items_by_list
    ON shopping_list_items (shopping_list_id, created_at, id);

    CREATE TABLE purchases_new (
      id TEXT PRIMARY KEY NOT NULL,
      market_id TEXT DEFAULT NULL,
      shopping_list_id TEXT DEFAULT NULL,
      status TEXT NOT NULL DEFAULT 'DRAFT',
      purchased_at TEXT DEFAULT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      deleted_at TEXT DEFAULT NULL,

      FOREIGN KEY (market_id)
        REFERENCES markets(id)
        ON DELETE RESTRICT,

      FOREIGN KEY (shopping_list_id)
        REFERENCES shopping_lists(id)
        ON DELETE SET NULL,

      CHECK (status IN ('DRAFT', 'COMPLETED')),
      CHECK (
        (status = 'DRAFT' AND purchased_at IS NULL)
        OR
        (
          status = 'COMPLETED'
          AND purchased_at IS NOT NULL
          AND length(trim(purchased_at)) > 0
        )
      ),
      CHECK (created_at <> ''),
      CHECK (updated_at <> '')
    );

    INSERT INTO purchases_new (
      id, market_id, shopping_list_id, status, purchased_at,
      created_at, updated_at, deleted_at
    )
    SELECT
      id, market_id, NULL, status, purchased_at,
      created_at, updated_at, deleted_at
    FROM purchases;

    DROP TABLE purchases;
    ALTER TABLE purchases_new RENAME TO purchases;

    CREATE UNIQUE INDEX purchases_single_active_draft
    ON purchases ((1))
    WHERE status = 'DRAFT' AND deleted_at IS NULL;

    CREATE INDEX purchases_completed_history
    ON purchases (purchased_at DESC, created_at DESC, id DESC)
    WHERE status = 'COMPLETED' AND deleted_at IS NULL;
  `);
}
