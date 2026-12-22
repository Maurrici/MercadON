import { addShoppingLists } from '@/database/migrations/008_shopping_lists';
import type { SQLiteDatabase } from 'expo-sqlite';
import { describe, expect, it, jest } from '@jest/globals';

describe('migration 008 - listas de compras', () => {
  it('cria listas, impede produto duplicado e preserva compras existentes', async () => {
    const execAsync = jest.fn<SQLiteDatabase['execAsync']>().mockResolvedValue();

    await addShoppingLists({ execAsync });

    const sql = execAsync.mock.calls[0][0];
    expect(sql).toContain('CREATE TABLE shopping_lists');
    expect(sql).toContain('CREATE TABLE shopping_list_items');
    expect(sql).toContain('UNIQUE (shopping_list_id, product_id)');
    expect(sql).toContain('shopping_list_id TEXT DEFAULT NULL');
    expect(sql).toContain('market_id TEXT DEFAULT NULL');
    expect(sql).toContain('id, market_id, NULL, status');
    expect(sql).toContain('ON DELETE SET NULL');
  });
});
