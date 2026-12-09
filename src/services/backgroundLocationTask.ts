import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import { PaceZoneStatus, TargetPace } from '../types';
import { DEFAULT_TARGET_PACE } from '../storage/preferences';
import { PaceCalculator } from './paceCalculator';
import { PaceAlertEngine } from './paceAlertEngine';
import { triggerPaceFeedback } from './feedback';

export const BACKGROUND_LOCATION_TASK = 'RITME_BACKGROUND_LOCATION';

export interface TrackingSnapshot {
  isRunning: boolean;
  startedAt: number;
  currentPaceSecondsPerKm: number | null;
  distanceMeters: number;
  zone: PaceZoneStatus;
}

type TrackingListener = (snapshot: TrackingSnapshot) => void;

// State di level modul agar bertahan di luar siklus hidup React Component
const calculator = new PaceCalculator();
const alertEngine = new PaceAlertEngine();
let activeTarget: TargetPace = DEFAULT_TARGET_PACE;

let snapshot: TrackingSnapshot = {
  isRunning: false,
  startedAt: 0,
  currentPaceSecondsPerKm: null,
  distanceMeters: 0,
  zone: 'IDLE',
};

const listeners = new Set<TrackingListener>();

function notifyListeners(): void {
  const copy = { ...snapshot };
  listeners.forEach((cb) => cb(copy));
}

/**
 * Definisi Background Task di top-level scope (wajib di luar komponen React).
 */
TaskManager.defineTask(BACKGROUND_LOCATION_TASK, async ({ data, error }) => {
  if (error || !snapshot.isRunning) {
    return;
  }

  const { locations } = data as { locations: Location.LocationObject[] };
  if (!locations || locations.length === 0) {
    return;
  }

  for (const loc of locations) {
    const result = calculator.addPoint({
      latitude: loc.coords.latitude,
      longitude: loc.coords.longitude,
      timestamp: loc.timestamp,
      accuracy: loc.coords.accuracy,
      speed: loc.coords.speed,
    });

    const evaluation = alertEngine.evaluate(
      result.currentPaceSecondsPerKm,
      activeTarget,
      loc.timestamp
    );

    snapshot = {
      ...snapshot,
      currentPaceSecondsPerKm: result.currentPaceSecondsPerKm,
      distanceMeters: result.totalDistanceMeters,
      zone: evaluation.zone,
    };

    if (evaluation.action !== 'NONE') {
      triggerPaceFeedback(evaluation.action);
    }
  }

  notifyListeners();
});

export function subscribeToTracking(listener: TrackingListener): () => void {
  listeners.add(listener);
  listener({ ...snapshot });
  return () => {
    listeners.delete(listener);
  };
}

export function getTrackingSnapshot(): TrackingSnapshot {
  return { ...snapshot };
}

export async function startBackgroundTracking(target: TargetPace): Promise<void> {
  activeTarget = target;
  calculator.reset();
  alertEngine.reset();

  snapshot = {
    isRunning: true,
    startedAt: Date.now(),
    currentPaceSecondsPerKm: null,
    distanceMeters: 0,
    zone: 'IDLE',
  };
  notifyListeners();

  await Location.startLocationUpdatesAsync(BACKGROUND_LOCATION_TASK, {
    accuracy: Location.Accuracy.BestForNavigation,
    timeInterval: 1000,
    distanceInterval: 1,
    foregroundService: {
      notificationTitle: 'RitMe Aktif',
      notificationBody: 'Melacak current pace Anda di latar belakang...',
      notificationColor: '#10B981',
    },
  });
}

export async function stopBackgroundTracking(): Promise<TrackingSnapshot> {
  const hasStarted = await Location.hasStartedLocationUpdatesAsync(
    BACKGROUND_LOCATION_TASK
  );
  if (hasStarted) {
    await Location.stopLocationUpdatesAsync(BACKGROUND_LOCATION_TASK);
  }

  const finalSnapshot = { ...snapshot };
  snapshot = {
    isRunning: false,
    startedAt: 0,
    currentPaceSecondsPerKm: null,
    distanceMeters: 0,
    zone: 'IDLE',
  };
  notifyListeners();

  return finalSnapshot;
}