import { GpsPoint } from '../types';
import { calculateDistanceMeters, calculatePaceSecondsPerKm } from '../utils/pace';

const MAX_ACCURACY_METERS = 20;
const ROLLING_WINDOW_MS = 12_000; // 12 detik
const MIN_WINDOW_DURATION_SEC = 5; // Butuh minimal 5 detik data agar pace tidak liar

export interface PaceCalculationResult {
  accepted: boolean;
  currentPaceSecondsPerKm: number | null;
  totalDistanceMeters: number;
}

export class PaceCalculator {
  private windowPoints: GpsPoint[] = [];
  private lastAcceptedPoint: GpsPoint | null = null;
  private totalDistanceMeters = 0;

  /**
   * Memproses titik GPS baru dan mengembalikan current pace hasil smoothing
   * serta akumulasi jarak total sesi.
   */
  public addPoint(point: GpsPoint): PaceCalculationResult {
    // 1. Filter akurasi GPS buruk
    if (point.accuracy !== null && point.accuracy > MAX_ACCURACY_METERS) {
      return {
        accepted: false,
        currentPaceSecondsPerKm: this.computeWindowPace(),
        totalDistanceMeters: this.totalDistanceMeters,
      };
    }

    // 2. Hitung tambahan jarak dari titik valid sebelumnya
    if (this.lastAcceptedPoint) {
      const segmentDistance = calculateDistanceMeters(
        this.lastAcceptedPoint.latitude,
        this.lastAcceptedPoint.longitude,
        point.latitude,
        point.longitude
      );
      // Abaikan lonjakan GPS ekstrem (> 12 m/detik = ~43 km/jam, mustahil untuk jogging)
      const dtSeconds = (point.timestamp - this.lastAcceptedPoint.timestamp) / 1000;
      if (dtSeconds > 0 && segmentDistance / dtSeconds <= 12) {
        this.totalDistanceMeters += segmentDistance;
      }
    }

    this.lastAcceptedPoint = point;
    this.windowPoints.push(point);

    // 3. Buang titik yang lebih tua dari 12 detik
    const cutoffTime = point.timestamp - ROLLING_WINDOW_MS;
    while (this.windowPoints.length > 0 && this.windowPoints[0].timestamp < cutoffTime) {
      this.windowPoints.shift();
    }

    return {
      accepted: true,
      currentPaceSecondsPerKm: this.computeWindowPace(),
      totalDistanceMeters: this.totalDistanceMeters,
    };
  }

  private computeWindowPace(): number | null {
    if (this.windowPoints.length < 2) {
      return null;
    }

    const first = this.windowPoints[0];
    const last = this.windowPoints[this.windowPoints.length - 1];
    const durationSeconds = (last.timestamp - first.timestamp) / 1000;

    if (durationSeconds < MIN_WINDOW_DURATION_SEC) {
      return null;
    }

    let windowDistance = 0;
    for (let i = 1; i < this.windowPoints.length; i++) {
      windowDistance += calculateDistanceMeters(
        this.windowPoints[i - 1].latitude,
        this.windowPoints[i - 1].longitude,
        this.windowPoints[i].latitude,
        this.windowPoints[i].longitude
      );
    }

    return calculatePaceSecondsPerKm(windowDistance, durationSeconds);
  }

  public reset(): void {
    this.windowPoints = [];
    this.lastAcceptedPoint = null;
    this.totalDistanceMeters = 0;
  }
}