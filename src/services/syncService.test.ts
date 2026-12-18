import { createSyncService } from './syncService';
import { Visit } from '../types/visit';

jest.mock('@react-native-community/netinfo', () => ({
  __esModule: true,
  default: { fetch: jest.fn() },
}));

const visit = (syncStatus: Visit['syncStatus'] = 'pending'): Visit => ({
  id: 'visit-1',
  shopName: 'Corner Shop',
  outcome: 'Interested',
  notes: '',
  visitedAt: '2025-01-01T10:00:00.000Z',
  syncStatus,
  lastSyncError: null,
});

function harness(initial: Visit[] = [visit()]) {
  const records = new Map(initial.map(row => [row.id, { ...row }]));
  const repository = {
    initializeDatabase: jest.fn(async () => {}),
    getUnsentVisits: jest.fn(async () =>
      [...records.values()].filter(
        row => row.syncStatus === 'pending' || row.syncStatus === 'failed',
      ),
    ),
    claimVisitForSync: jest.fn(async (id: string) => {
      const row = records.get(id);
      if (!row || (row.syncStatus !== 'pending' && row.syncStatus !== 'failed'))
        return false;
      row.syncStatus = 'syncing';
      row.lastSyncError = null;
      return true;
    }),
    setSyncState: jest.fn(
      async (
        id: string,
        status: Visit['syncStatus'],
        error: string | null = null,
      ) => {
        const row = records.get(id);
        if (!row) throw new Error('missing row');
        row.syncStatus = status;
        row.lastSyncError = error;
      },
    ),
  };
  const connectivity = {
    fetch: jest.fn(
      async (): Promise<{
        isConnected: boolean | null;
        isInternetReachable: boolean | null;
      }> => ({ isConnected: true, isInternetReachable: true }),
    ),
  };
  const api = jest.fn(async (_row: Visit, _key: string) => {});
  const service = createSyncService({
    repository,
    connectivity,
    api,
    timeoutMs: 20,
  });
  return { records, repository, connectivity, api, ...service };
}

describe('visit synchronization', () => {
  it('keeps an offline local save pending without calling the API', async () => {
    const h = harness();
    h.connectivity.fetch.mockResolvedValue({
      isConnected: false,
      isInternetReachable: false,
    });
    await h.syncVisit(visit());
    expect(h.records.get('visit-1')?.syncStatus).toBe('pending');
    expect(h.api).not.toHaveBeenCalled();
    expect(h.repository.claimVisitForSync).not.toHaveBeenCalled();
  });

  it('treats null connectivity as offline', async () => {
    const h = harness();
    h.connectivity.fetch.mockResolvedValue({
      isConnected: null,
      isInternetReachable: null,
    });
    await h.syncUnsentVisits();
    expect(h.records.get('visit-1')?.syncStatus).toBe('pending');
    expect(h.api).not.toHaveBeenCalled();
  });

  it('marks a successful request synced and uses visit.id as its idempotency key', async () => {
    const h = harness();
    await h.syncVisit(visit());
    expect(h.records.get('visit-1')?.syncStatus).toBe('synced');
    expect(h.api).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'visit-1' }),
      'visit-1',
    );
  });

  it('persists API failure and retries the failed record successfully', async () => {
    const h = harness();
    h.api.mockRejectedValueOnce(new Error('request failed'));
    await h.syncVisit(visit());
    expect(h.records.get('visit-1')).toMatchObject({
      syncStatus: 'failed',
      lastSyncError: 'request failed',
    });
    await h.syncVisit(visit('failed'));
    expect(h.records.get('visit-1')?.syncStatus).toBe('synced');
  });

  it('marks timed out requests failed while preserving the local record', async () => {
    const h = harness();
    h.api.mockImplementation(() => new Promise<void>(() => {}));
    await h.syncVisit(visit());
    expect(h.records.get('visit-1')).toMatchObject({
      syncStatus: 'failed',
      lastSyncError: 'Synchronization request timed out.',
    });
  });

  it('prevents overlapping sync calls for the same visit', async () => {
    const h = harness();
    let complete!: () => void;
    h.api.mockImplementation(
      () =>
        new Promise<void>(resolve => {
          complete = resolve;
        }),
    );
    const first = h.syncVisit(visit());
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
    const second = h.syncVisit(visit());
    await second;
    expect(h.api).toHaveBeenCalledTimes(1);
    complete();
    await first;
    expect(h.records.get('visit-1')?.syncStatus).toBe('synced');
  });

  it('only attempts pending and failed records', async () => {
    const h = harness([
      visit('pending'),
      { ...visit('synced'), id: 'done' },
      { ...visit('syncing'), id: 'busy' },
    ]);
    await h.syncUnsentVisits();
    expect(h.api).toHaveBeenCalledTimes(1);
    expect(h.api.mock.calls[0][1]).toBe('visit-1');
  });
});
