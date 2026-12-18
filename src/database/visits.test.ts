jest.mock('react-native-sqlite-storage', () => ({
  __esModule: true,
  default: { enablePromise: jest.fn(), openDatabase: jest.fn() },
}));

type Row = Record<string, any>;
function mockConnection(rows: Row[]) {
  const executeSql = jest.fn(async (sql: string, params: any[] = []) => {
    let rowsAffected = 0;
    if (sql.startsWith('CREATE TABLE')) {
      // Schema setup only.
    } else if (
      sql.includes("SET sync_status = 'pending' WHERE sync_status = 'syncing'")
    ) {
      rows.forEach(row => {
        if (row.sync_status === 'syncing') {
          row.sync_status = 'pending';
          rowsAffected++;
        }
      });
    } else if (sql.startsWith('INSERT INTO visits')) {
      rows.push({
        id: params[0],
        shop_name: params[1],
        outcome: params[2],
        notes: params[3],
        visited_at: params[4],
        sync_status: 'pending',
        last_sync_error: null,
      });
      rowsAffected = 1;
    } else if (sql.includes("sync_status IN ('pending','failed')")) {
      const found = rows.filter(
        row => row.sync_status === 'pending' || row.sync_status === 'failed',
      );
      return [
        {
          rowsAffected: 0,
          rows: { length: found.length, item: (i: number) => found[i] },
        },
      ];
    } else if (sql.startsWith('SELECT * FROM visits')) {
      return [
        {
          rowsAffected: 0,
          rows: { length: rows.length, item: (i: number) => rows[i] },
        },
      ];
    }
    return [{ rowsAffected, rows: { length: 0, item: () => undefined } }];
  });
  return { executeSql };
}

describe('SQLite visit persistence recovery', () => {
  beforeEach(() => jest.resetModules());

  it('saves offline visits locally as pending', async () => {
    const rows: Row[] = [];
    const sqlite = require('react-native-sqlite-storage').default;
    sqlite.openDatabase.mockResolvedValue(mockConnection(rows));
    const db = require('./visits');
    const saved = await db.addVisit({
      shopName: 'Local Shop',
      outcome: 'Interested',
      notes: 'offline',
    });
    expect(saved.syncStatus).toBe('pending');
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      shop_name: 'Local Shop',
      sync_status: 'pending',
    });
  });

  it('recovers syncing rows to pending after initialization, preserving the visit', async () => {
    const rows: Row[] = [
      {
        id: 'stale',
        shop_name: 'Shop',
        outcome: 'Follow Up',
        notes: '',
        visited_at: '2025-01-01T10:00:00.000Z',
        sync_status: 'syncing',
        last_sync_error: null,
      },
    ];
    const sqlite = require('react-native-sqlite-storage').default;
    sqlite.openDatabase.mockResolvedValue(mockConnection(rows));
    const db = require('./visits');
    await db.initializeDatabase();
    const unsent = await db.getUnsentVisits();
    expect(unsent).toHaveLength(1);
    expect(unsent[0]).toMatchObject({ id: 'stale', syncStatus: 'pending' });
  });

  it('clears a failed database open promise and allows initialization retry', async () => {
    const rows: Row[] = [];
    const sqlite = require('react-native-sqlite-storage').default;
    sqlite.openDatabase
      .mockRejectedValueOnce(new Error('open failed'))
      .mockResolvedValueOnce(mockConnection(rows));
    const db = require('./visits');
    await expect(db.initializeDatabase()).rejects.toThrow('open failed');
    await expect(db.initializeDatabase()).resolves.toBeUndefined();
    expect(sqlite.openDatabase).toHaveBeenCalledTimes(2);
  });
});
