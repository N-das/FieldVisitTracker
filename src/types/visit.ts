export type VisitOutcome = 'Interested' | 'Not Interested' | 'Follow Up';
export type SyncStatus = 'pending' | 'syncing' | 'synced' | 'failed';

export interface Visit {
  id: string;
  shopName: string;
  outcome: VisitOutcome;
  notes: string;
  visitedAt: string;
  syncStatus: SyncStatus;
  lastSyncError: string | null;
}
