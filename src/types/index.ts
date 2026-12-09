export type PaceZoneStatus =
  | 'IDLE'
  | 'IN_ZONE'
  | 'TOO_FAST'
  | 'TOO_SLOW'
  | 'WALKING';

export interface TargetPace {
    /** Batas pace tercepat dalam detik/km (contoh 7:15 = 435 detik) */
    minSecondsPerKm: number;
    /** Batas pace terlambat dalam detik/km (contoh 7:45 = 465 detik) */
    maxSecondsPerKm: number;
    /** Batas mode jalan dalam detik/km (contoh 10:00 = 600 detik) */
    walkingCutoffSecondsPerKm: number;
}

export interface GpsPoint {
    latitude: number;
    longitude: number;
    timestamp: number; //ms
    accuracy: number | null; //meter
    speed: number | null; //m/s
}

export interface RunSession {
    id: number;
    startedAt: number; // timestamp ms
    endedAt: number; // timestamp ms
    durationSeconds: number;
    distanceMeters: number;
    avgPaceSecondsPerKm: number | null;
    targetMinPace: number;
    targetMaxPace: number;
}