import NetInfo from '@react-native-community/netinfo';
import {getUnsentVisits, initializeDatabase, setSyncState} from '../database/visits';
import {Visit} from '../types/visit';

const active = new Set<string>();

// Replace this stub with a POST request. A small failure rate keeps retry states testable.
async function fakeApi(visit: Visit): Promise<void> {
  await new Promise<void>(resolve => setTimeout(resolve, 350));
  if (Math.random() < 0.2) throw new Error('The server could not be reached.');
  // Referencing the record makes the payload boundary explicit for a real API replacement.
  if (!visit.id) throw new Error('Visit is missing an ID.');
}

export async function syncVisit(visit: Visit): Promise<void> {
  if (active.has(visit.id)) return;
  active.add(visit.id);
  try {
    const network = await NetInfo.fetch();
    if (!network.isConnected) throw new Error('You are offline. The visit is saved on this device.');
    await setSyncState(visit.id, 'syncing');
    await fakeApi(visit);
    await setSyncState(visit.id, 'synced');
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Synchronization failed.';
    await setSyncState(visit.id, 'failed', message);
  } finally {
    active.delete(visit.id);
  }
}

export async function syncUnsentVisits(): Promise<void> {
  await initializeDatabase();
  const network = await NetInfo.fetch();
  if (!network.isConnected) return;
  const visits = await getUnsentVisits();
  await Promise.all(visits.map(syncVisit));
}
