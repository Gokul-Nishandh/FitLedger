import { openDatabaseAsync } from 'expo-sqlite';

let database: ReturnType<typeof openDatabaseAsync> | undefined;
async function open() {
  database ??= openDatabaseAsync('fitledger.db').then(async (db) => {
    await db.execAsync('CREATE TABLE IF NOT EXISTS local_values (key TEXT PRIMARY KEY, value TEXT NOT NULL)');
    return db;
  });
  return database;
}

export const local = {
  async remove(key: string) { await (await open()).runAsync('DELETE FROM local_values WHERE key = ?', key); },
  async get(key: string) {
    return (await (await open()).getFirstAsync<{ value: string }>('SELECT value FROM local_values WHERE key = ?', key))?.value ?? null;
  },
  async set(key: string, value: string) {
    await (await open()).runAsync('INSERT INTO local_values VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value', key, value);
  },
};
