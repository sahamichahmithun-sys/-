import type { User } from 'firebase/auth';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DEFAULT_SETTINGS } from '../db/seed';
import { trackerRepo as dexieRepo } from '../repositories/dexieRepository';
import { FirestoreTrackerRepository } from '../repositories/firestoreRepository';
import type { TrackerRepository } from '../repositories/trackerRepository';
import type { TrackerSnapshot } from '../types/models';

const EMPTY_SNAPSHOT: TrackerSnapshot = {
  categories: [],
  accounts: [],
  activities: [],
  expenses: [],
  tasks: [],
  habits: [],
  budgets: [],
  recurringRules: [],
  debts: [],
  exercises: [],
  workoutTemplates: [],
  workouts: [],
  workoutSets: [],
  bodyMetrics: [],
  dailyCheckIns: [],
  savingsGoals: [],
  activeTimer: null,
  settings: DEFAULT_SETTINGS,
};

export type SyncMode = 'local' | 'cloud';

export function useTrackerData(user: User | null, authReady: boolean) {
  const [snapshot, setSnapshot] = useState<TrackerSnapshot>(EMPTY_SNAPSHOT);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [fatalError, setFatalError] = useState<Error | null>(null);

  const cloudRepoRef = useRef<FirestoreTrackerRepository | null>(null);

  const repo: TrackerRepository = useMemo(() => {
    if (cloudRepoRef.current) {
      cloudRepoRef.current.dispose();
      cloudRepoRef.current = null;
    }
    if (user) {
      const nextCloudRepo = new FirestoreTrackerRepository(user);
      cloudRepoRef.current = nextCloudRepo;
      return nextCloudRepo;
    }
    return dexieRepo;
  }, [user]);

  const syncMode: SyncMode = user ? 'cloud' : 'local';

  useEffect(() => {
    if (!authReady) return;

    let active = true;
    setLoading(true);
    setFatalError(null);

    const loadSnapshot = async () => {
      try {
        const next = await repo.getSnapshot();
        if (active) {
          setSnapshot(next);
        }
      } catch (err) {
        if (active) {
          setFatalError(err instanceof Error ? err : new Error(String(err)));
        }
      }
    };

    async function init() {
      try {
        await repo.ensureSeeded();
        const initial = await repo.getSnapshot();
        if (active) {
          setSnapshot(initial);
          setLoading(false);
        }
      } catch (err) {
        if (active) {
          setLoading(false);
          setFatalError(err instanceof Error ? err : new Error(String(err)));
        }
      }
    }

    void init();

    const unsubscribe = repo.subscribe(() => {
      void loadSnapshot();
    });

    return () => {
      active = false;
      unsubscribe();
      if (repo instanceof FirestoreTrackerRepository) {
        repo.dispose();
      }
    };
  }, [repo, authReady]);

  const syncLocalToCloud = useCallback(async (): Promise<number> => {
    if (!(repo instanceof FirestoreTrackerRepository)) {
      return 0;
    }
    setSyncing(true);
    try {
      await dexieRepo.ensureSeeded();
      const localSnap = await dexieRepo.getSnapshot();
      const count = await repo.syncFromLocal(localSnap);
      return count;
    } finally {
      setSyncing(false);
    }
  }, [repo]);

  const refreshCloud = useCallback(async (): Promise<void> => {
    if (!(repo instanceof FirestoreTrackerRepository)) return;
    setSyncing(true);
    try {
      const refreshed = await repo.refreshFromCloud();
      setSnapshot(refreshed);
    } finally {
      setSyncing(false);
    }
  }, [repo]);

  // Surface uncaught Firestore errors cleanly to ErrorBoundary.
  if (fatalError) {
    throw fatalError;
  }

  return {
    snapshot,
    loading,
    syncing,
    syncMode,
    repo,
    syncLocalToCloud,
    refreshCloud,
  };
}
