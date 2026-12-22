import { createInitialSchema } from '@/database/migrations/001_initial_schema';
import type { SQLiteDatabase } from 'expo-sqlite';
import { applyCatalogIdentityRules } from './002_catalog_identity';
import { seedInitialCategories } from './003_seed_categories';
import { addCategoryDescriptions } from './004_add_category_descriptions';
import { addProductCommercializationType } from './005_add_product_commercialization_type';
import { createPurchaseFoundation } from './006_purchase_foundation';
import { normalizePurchaseDates } from './007_normalize_purchase_dates';
import { addShoppingLists } from './008_shopping_lists';

type MigrationConnection = Pick<SQLiteDatabase, 'execAsync' | 'getAllAsync' | 'runAsync'>;

type Migration = {
  version: number;
  up: (db: MigrationConnection) => Promise<void>;
  requiresForeignKeysOff?: boolean;
};

const MIGRATIONS: readonly Migration[] = [
  { version: 1, up: createInitialSchema },
  { version: 2, up: applyCatalogIdentityRules, requiresForeignKeysOff: true },
  { version: 3, up: seedInitialCategories },
  { version: 4, up: addCategoryDescriptions },
  { version: 5, up: addProductCommercializationType, requiresForeignKeysOff: true },
  { version: 6, up: createPurchaseFoundation, requiresForeignKeysOff: true },
  { version: 7, up: normalizePurchaseDates },
  { version: 8, up: addShoppingLists, requiresForeignKeysOff: true },
];

const DATABASE_VERSION = MIGRATIONS.at(-1)?.version ?? 0;

type UserVersionRow = {
  user_version: number;
};

export async function migrateDatabase(database: SQLiteDatabase): Promise<void> {
  const result = await database.getFirstAsync<UserVersionRow>('PRAGMA user_version;');

  if (!result || !Number.isInteger(result.user_version)) {
    throw new Error('Não foi possível consultar a versão do banco.');
  }

  if (result.user_version > DATABASE_VERSION) {
    throw new Error(
      `Versão do banco incompatível: (${result.user_version}) > (${DATABASE_VERSION})`,
    );
  }

  let currentVersion = result.user_version;

  for (const migration of MIGRATIONS) {
    if (migration.version <= currentVersion) {
      continue;
    }

    if (migration.version !== currentVersion + 1) {
      throw new Error(
        `Sequência de migrations inválida: esperado ${currentVersion + 1}, encontrado ${migration.version}.`,
      );
    }

    const disableForeignKeys = migration.requiresForeignKeysOff === true;

    if (disableForeignKeys) {
      await database.execAsync('PRAGMA foreign_keys = OFF;');
    }

    try {
      await database.withExclusiveTransactionAsync(async (txn) => {
        await migration.up(txn);

        if (disableForeignKeys) {
          const violation = await txn.getFirstAsync<{
            table: string;
            rowid: number;
            parent: string;
            fkid: number;
          }>('PRAGMA foreign_key_check;');

          if (violation) {
            throw new Error(
              `A migration ${migration.version} violou uma foreign key em ${violation.table}.`,
            );
          }
        }

        await txn.execAsync(`PRAGMA user_version = ${migration.version};`);
      });
    } finally {
      if (disableForeignKeys) {
        await database.execAsync('PRAGMA foreign_keys = ON;');

        const foreignKeys = await database.getFirstAsync<{ foreign_keys: number }>(
          'PRAGMA foreign_keys;',
        );

        if (foreignKeys?.foreign_keys !== 1) {
          throw new Error('Não foi possível reativar as foreign keys após a migration.');
        }
      }
    }

    currentVersion = migration.version;
  }

  if (currentVersion !== DATABASE_VERSION) {
    throw new Error('O banco não executou todas as migrations');
  }
}
