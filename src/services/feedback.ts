import { Vibration } from 'react-native';
import { AlertAction } from './paceAlertEngine';

/**
 * Memicu pola getaran berbeda berdasarkan jenis peringatan pace.
 * Format array Android: [delay_ms, vibrate_ms, pause_ms, vibrate_ms, ...]
 */
export function triggerPaceFeedback(action: AlertAction): void {
  if (action === 'VIBRATE_TOO_FAST') {
    // 2 getaran pendek tegas
    Vibration.vibrate([0, 180, 120, 180]);
  } else if (action === 'VIBRATE_TOO_SLOW') {
    // 1 getaran panjang
    Vibration.vibrate([0, 650]);
  }
}