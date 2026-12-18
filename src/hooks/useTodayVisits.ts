import {useCallback, useEffect, useState} from 'react';
import {addVisit, initializeDatabase, listTodayVisits} from '../database/visits';
import {syncUnsentVisits, syncVisit} from '../services/syncService';
import {Visit, VisitOutcome} from '../types/visit';

export function useTodayVisits() {
  const [visits, setVisits] = useState<Visit[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const refresh = useCallback(async () => {
    try { setError(null); setVisits(await listTodayVisits()); }
    catch (e) { setError(e instanceof Error ? e.message : 'Could not load visits.'); }
    finally { setLoading(false); setRefreshing(false); }
  }, []);

  useEffect(() => {
    let mounted = true;
    initializeDatabase().then(async () => {
      if (!mounted) return;
      await refresh();
      await syncUnsentVisits();
      if (mounted) await refresh();
    }).catch(e => {
      if (mounted) { setError(e instanceof Error ? e.message : 'Could not open local storage.'); setLoading(false); }
    });
    return () => { mounted = false; };
  }, [refresh]);

  const createVisit = useCallback(async (input: {shopName: string; outcome: VisitOutcome; notes: string}) => {
    const visit = await addVisit(input); // SQLite commit completes before any network call.
    await refresh();
    await syncVisit(visit);
    await refresh();
  }, [refresh]);

  const retry = useCallback(async (visit: Visit) => { await syncVisit(visit); await refresh(); }, [refresh]);
  const reload = useCallback(async () => { setRefreshing(true); await refresh(); }, [refresh]);
  return {visits, loading, error, refreshing, reload, createVisit, retry};
}
