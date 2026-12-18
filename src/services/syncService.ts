import NetInfo from '@react-native-community/netinfo';
import {
  claimVisitForSync,
  getUnsentVisits,
  initializeDatabase,
  setSyncState,
} from '../database/visits';
import { Visit } from '../types/visit';

type Connectivity = {
  isConnected: boolean | null;
  isInternetReachable?: boolean | null;
};

type SyncRepository = {
  initializeDatabase: () => Promise<void>;
  getUnsentVisits: () => Promise<Visit[]>;
  claimVisitForSync: (id: string) => Promise<boolean>;
  setSyncState: (
    id: string,
    status: Visit['syncStatus'],
    error?: string | null,
  ) => Promise<void>;
};

type SyncDependencies = {
  repository: SyncRepository;
  connectivity: { fetch: () => Promise<Connectivity> };
  api: (visit: Visit, idempotencyKey: string) => Promise<void>;
  timeoutMs?: number;
};

const active = new Set<string>();

// A production API must deduplicate requests server-side using this key. The
// local ID remains stable across retries, including retries after a lost reply.
async function fakeApi(visit: Visit, idempotencyKey: string): Promise<void> {
  await new Promise<void>(resolve => setTimeout(resolve, 350));
  if (!visit.id || idempotencyKey !== visit.id) {
    throw new Error('Visit is missing a valid idempotency key.');
  }
  if (Math.random() < 0.2) throw new Error('The server could not be reached.');
}

function withTimeout<T>(request: Promise<T>, timeoutMs: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(new Error('Synchronization request timed out.')),
      timeoutMs,
    );
  });
  return Promise.race([request, timeout]).finally(() => clearTimeout(timer));
}

export function createSyncService({
  repository,
  connectivity,
  api,
  timeoutMs = 10_000,
}: SyncDependencies) {
  async function isOnline(): Promise<boolean> {
    try {
      const state = await connectivity.fetch();
      // Unknown reachability is treated as offline; it never changes visit state.
      return (
        state.isConnected === true &&
        state.isInternetReachable !== false &&
        state.isInternetReachable !== null
      );
    } catch (error) {
      console.warn(
        'Could not check network connectivity; visits remain queued.',
        error,
      );
      return false;
    }
  }

  async function syncVisit(visit: Visit): Promise<void> {
    if (visit.syncStatus !== 'pending' && visit.syncStatus !== 'failed') return;
    if (active.has(visit.id)) return;
    active.add(visit.id);
    try {
      await repository.initializeDatabase();
      if (!(await isOnline())) return;

      // Atomic SQLite claim prevents separate callers from sending the same row.
      if (!(await repository.claimVisitForSync(visit.id))) return;
      try {
        await withTimeout(api(visit, visit.id), timeoutMs);
      } catch (error) {
        const message =
          error instanceof Error ? error.message : 'Synchronization failed.';
        await repository.setSyncState(visit.id, 'failed', message);
        return;
      }
      await repository.setSyncState(visit.id, 'synced', null);
    } finally {
      active.delete(visit.id);
    }
  }

  async function syncUnsentVisits(): Promise<void> {
    await repository.initializeDatabase();
    if (!(await isOnline())) return;
    const visits = await repository.getUnsentVisits();
    await Promise.all(visits.map(syncVisit));
  }

  return { syncVisit, syncUnsentVisits };
}

const service = createSyncService({
  repository: {
    initializeDatabase,
    getUnsentVisits,
    claimVisitForSync,
    setSyncState,
  },
  connectivity: NetInfo,
  api: fakeApi,
});

export const syncVisit = service.syncVisit;
export const syncUnsentVisits = service.syncUnsentVisits;
