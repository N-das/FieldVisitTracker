import SQLite, { SQLiteDatabase, ResultSet } from 'react-native-sqlite-storage';
import { Visit, VisitOutcome, SyncStatus } from '../types/visit';

SQLite.enablePromise(true);
let database: Promise<SQLiteDatabase> | undefined;
let initialization: Promise<void> | undefined;

function db(): Promise<SQLiteDatabase> {
  if (!database)
    database = SQLite.openDatabase({
      name: 'field-visits.db',
      location: 'default',
    });
  return database;
}

function query(sql: string, params: any[] = []): Promise<ResultSet> {
  return db()
    .then(connection => connection.executeSql(sql, params))
    .then(results => results[0]);
}

export function initializeDatabase(): Promise<void> {
  if (!initialization)
    initialization = (async () => {
      await query(`CREATE TABLE IF NOT EXISTS visits (
    id TEXT PRIMARY KEY NOT NULL,
    shop_name TEXT NOT NULL,
    outcome TEXT NOT NULL CHECK(outcome IN ('Interested','Not Interested','Follow Up')),
    notes TEXT NOT NULL DEFAULT '',
    visited_at TEXT NOT NULL,
    sync_status TEXT NOT NULL DEFAULT 'pending' CHECK(sync_status IN ('pending','syncing','synced','failed')),
    last_sync_error TEXT
    )`);
      // A process killed mid request must not strand a visit in "syncing".
      await query(
        "UPDATE visits SET sync_status = 'pending' WHERE sync_status = 'syncing'",
      );
    })();
  return initialization;
}

function fromRow(row: Record<string, unknown>): Visit {
  return {
    id: String(row.id),
    shopName: String(row.shop_name),
    outcome: row.outcome as VisitOutcome,
    notes: String(row.notes),
    visitedAt: String(row.visited_at),
    syncStatus: row.sync_status as SyncStatus,
    lastSyncError:
      row.last_sync_error == null ? null : String(row.last_sync_error),
  };
}

export async function listTodayVisits(): Promise<Visit[]> {
  await initializeDatabase();
  const result =
    await query(`SELECT * FROM visits WHERE date(visited_at, 'localtime') = date('now', 'localtime')
    ORDER BY visited_at DESC`);
  return Array.from({ length: result.rows.length }, (_, index) =>
    fromRow(result.rows.item(index)),
  );
}

export async function addVisit(input: {
  shopName: string;
  outcome: VisitOutcome;
  notes: string;
}): Promise<Visit> {
  await initializeDatabase();
  const visit: Visit = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`,
    shopName: input.shopName.trim(),
    outcome: input.outcome,
    notes: input.notes.trim(),
    visitedAt: new Date().toISOString(),
    syncStatus: 'pending',
    lastSyncError: null,
  };
  // Persist before the caller is allowed to start synchronization.
  await query(
    `INSERT INTO visits (id, shop_name, outcome, notes, visited_at, sync_status)
    VALUES (?, ?, ?, ?, ?, 'pending')`,
    [visit.id, visit.shopName, visit.outcome, visit.notes, visit.visitedAt],
  );
  return visit;
}

export async function getUnsentVisits(): Promise<Visit[]> {
  await initializeDatabase();
  const result = await query(
    "SELECT * FROM visits WHERE sync_status IN ('pending','failed') ORDER BY visited_at ASC",
  );
  return Array.from({ length: result.rows.length }, (_, index) =>
    fromRow(result.rows.item(index)),
  );
}

export async function setSyncState(
  id: string,
  status: SyncStatus,
  error: string | null = null,
): Promise<void> {
  await initializeDatabase();
  await query(
    'UPDATE visits SET sync_status = ?, last_sync_error = ? WHERE id = ?',
    [status, error, id],
  );
}
