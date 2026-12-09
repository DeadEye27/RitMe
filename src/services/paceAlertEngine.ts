import { PaceZoneStatus, TargetPace } from '../types';

export type AlertAction = 'NONE' | 'VIBRATE_TOO_FAST' | 'VIBRATE_TOO_SLOW';

const GRACE_PERIOD_MS = 10_000; // 10 detik konsisten di luar zona sebelum bergetar

export interface AlertEvaluation {
  zone: PaceZoneStatus;
  action: AlertAction;
  isArmed: boolean;
}

export class PaceAlertEngine {
  private isArmed = true;
  private outOfZoneSince: number | null = null;
  private pendingZone: 'TOO_FAST' | 'TOO_SLOW' | null = null;

  /**
   * Mengevaluasi current pace terhadap target dan menentukan apakah
   * getaran/notifikasi perlu dipicu.
   */
  public evaluate(
    currentPaceSecondsPerKm: number | null,
    target: TargetPace,
    nowMs: number = Date.now()
  ): AlertEvaluation {
    if (currentPaceSecondsPerKm === null) {
      this.resetGraceTimer();
      return { zone: 'IDLE', action: 'NONE', isArmed: this.isArmed };
    }

    // 1. Walking Cutoff: berhenti mendadak / berjalan -> abaikan alarm
    if (currentPaceSecondsPerKm > target.walkingCutoffSecondsPerKm) {
      this.resetGraceTimer();
      return { zone: 'WALKING', action: 'NONE', isArmed: this.isArmed };
    }

    // 2. Di dalam zona target -> Re-arm sistem agar siap memberi peringatan lagi nanti
    if (
      currentPaceSecondsPerKm >= target.minSecondsPerKm &&
      currentPaceSecondsPerKm <= target.maxSecondsPerKm
    ) {
      this.isArmed = true;
      this.resetGraceTimer();
      return { zone: 'IN_ZONE', action: 'NONE', isArmed: this.isArmed };
    }

    // 3. Di luar zona (terlalu cepat atau terlalu lambat)
    const zone: 'TOO_FAST' | 'TOO_SLOW' =
      currentPaceSecondsPerKm < target.minSecondsPerKm ? 'TOO_FAST' : 'TOO_SLOW';

    // Jika sudah pernah bergetar (muted), tunggu sampai kembali ke IN_ZONE
    if (!this.isArmed) {
      return { zone, action: 'NONE', isArmed: this.isArmed };
    }

    // Mulai atau lanjutkan timer Grace Period
    if (this.pendingZone !== zone || this.outOfZoneSince === null) {
      this.pendingZone = zone;
      this.outOfZoneSince = nowMs;
      return { zone, action: 'NONE', isArmed: this.isArmed };
    }

    // Jika sudah melewati 10 detik konsisten di luar zona -> picu sekali (One-Shot)
    if (nowMs - this.outOfZoneSince >= GRACE_PERIOD_MS) {
      this.isArmed = false;
      this.resetGraceTimer();
      const action: AlertAction =
        zone === 'TOO_FAST' ? 'VIBRATE_TOO_FAST' : 'VIBRATE_TOO_SLOW';
      return { zone, action, isArmed: this.isArmed };
    }

    return { zone, action: 'NONE', isArmed: this.isArmed };
  }

  private resetGraceTimer(): void {
    this.outOfZoneSince = null;
    this.pendingZone = null;
  }

  public reset(): void {
    this.isArmed = true;
    this.resetGraceTimer();
  }
}