import Storage from 'expo-sqlite/kv-store';
import { TargetPace } from '../types';

const TARGET_PACE_KEY = 'ritme_target_pace';

export const DEFAULT_TARGET_PACE: TargetPace = {
  minSecondsPerKm: 435, // 7:15 /km
  maxSecondsPerKm: 465, // 7:45 /km
  walkingCutoffSecondsPerKm: 600, // 10:00 /km
};

/**
 * Mengambil preferensi target pace terakhir yang disimpan user.
 * Mengembalikan nilai default jika belum pernah disimpan atau data korup.
 */
export async function loadTargetPace(): Promise<TargetPace> {
  try {
    const raw = await Storage.getItem(TARGET_PACE_KEY);
    if (!raw) {
      return DEFAULT_TARGET_PACE;
    }
    const parsed = JSON.parse(raw) as Partial<TargetPace>;
    return {
      minSecondsPerKm: parsed.minSecondsPerKm ?? DEFAULT_TARGET_PACE.minSecondsPerKm,
      maxSecondsPerKm: parsed.maxSecondsPerKm ?? DEFAULT_TARGET_PACE.maxSecondsPerKm,
      walkingCutoffSecondsPerKm:
        parsed.walkingCutoffSecondsPerKm ?? DEFAULT_TARGET_PACE.walkingCutoffSecondsPerKm,
    };
  } catch {
    return DEFAULT_TARGET_PACE;
  }
}

/**
 * Menyimpan preferensi target pace terbaru ke kv-store.
 */
export async function saveTargetPace(target: TargetPace): Promise<void> {
  await Storage.setItem(TARGET_PACE_KEY, JSON.stringify(target));
}