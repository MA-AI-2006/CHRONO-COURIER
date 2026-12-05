import { DEFAULT_SAVE_DATA } from './crewData';
import { SaveData } from './types';

const STORAGE_KEY = 'chrono_courier_save_v1';

export function loadSaveData(): SaveData {
  if (typeof window === 'undefined') return structuredClone(DEFAULT_SAVE_DATA);
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_SAVE_DATA);
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    return {
      ...DEFAULT_SAVE_DATA,
      ...parsed,
      equippedTools:
        parsed.equippedTools && parsed.equippedTools.length > 0
          ? parsed.equippedTools
          : [...(DEFAULT_SAVE_DATA.equippedTools || ['temporal_cloak', 'emp_device'])],
      equippedCosmetics: {
        ...DEFAULT_SAVE_DATA.equippedCosmetics,
        ...(parsed.equippedCosmetics || {}),
      },
      stats: {
        ...DEFAULT_SAVE_DATA.stats,
        ...(parsed.stats || {}),
      },
      settings: {
        ...DEFAULT_SAVE_DATA.settings,
        ...(parsed.settings || {}),
      },
    };
  } catch {
    return structuredClone(DEFAULT_SAVE_DATA);
  }
}

export function persistSaveData(data: SaveData): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // ignore quota errors gracefully
  }
}

export function resetSaveData(): SaveData {
  const fresh = structuredClone(DEFAULT_SAVE_DATA);
  fresh.hasStarted = true;
  persistSaveData(fresh);
  return fresh;
}
