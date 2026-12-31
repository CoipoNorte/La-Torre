import { loadData, saveData, deleteData } from '../lib/db';
import type { GlobalProfile, RunState } from '../types/game';

export const PROFILE_KEY = 'profile';
export const RUN_KEY = 'currentRun';

export const DEFAULT_PROFILE: GlobalProfile = {
  unlockedClasses: ['caballero', 'mago', 'picaro'],
  ascendedClasses: [],
  bestiary: {},
  highScores: [],
  foundNotes: [],
  discoveredItems: [],
  settings: {
    musicEnabled: true,
    sfxEnabled: true,
    musicVol: 0.3,
    sfxVol: 0.6,
    textSpeed: 30,
    narratorEnabled: false,
    narratorVol: 0.8,
    narratorRate: 0.85,
    narratorVoice: 'female',
  },
};

export async function loadProfile(): Promise<GlobalProfile | null> {
  return loadData<GlobalProfile>(PROFILE_KEY);
}

export async function loadRun(): Promise<RunState | null> {
  return loadData<RunState>(RUN_KEY);
}

export async function persistProfile(profile: GlobalProfile): Promise<void> {
  await saveData(PROFILE_KEY, profile);
}

export async function persistRun(run: RunState): Promise<void> {
  await saveData(RUN_KEY, run);
}

export async function clearRun(): Promise<void> {
  await deleteData(RUN_KEY);
}

export function discoverItem(profile: GlobalProfile, itemId: string): GlobalProfile {
  if (profile.discoveredItems.includes(itemId)) return profile;
  return { ...profile, discoveredItems: [...profile.discoveredItems, itemId] };
}

export function recordFoundNote(profile: GlobalProfile, noteIdx: number): GlobalProfile {
  if (profile.foundNotes.includes(noteIdx)) return profile;
  return { ...profile, foundNotes: [...profile.foundNotes, noteIdx] };
}
