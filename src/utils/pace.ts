/** 
* mengubah detik/km menjadi format "mm:ss" 
* contoh: 435 -> "7:15"
*/

export function formatPace(secondsPerKm: number | null): string {
    if (secondsPerKm === null || !Number.isFinite(secondsPerKm) || secondsPerKm <= 0) {
        return '--:--';
    }
    // Batasi tampilan agar tidak memunculkan angka absurd seperti 99:59 saat diam
    if (secondsPerKm > 1800) {
        return '--:--';
    }
    const rounded = Math.round(secondsPerKm);
    const mins = Math.floor(rounded / 60);
    const secs = rounded % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
}

/** 
* mengubah durasi total (detik) menjadi format "hh:mm:ss" atau "mm:ss" jika durasi kurang dari 1 jam 
*/
export function formatDuration(totalSeconds: number): string {
    const secs = Math.max(0, Math.floor(totalSeconds));
    const hours = Math.floor(secs / 3600);
    const mins = Math.floor((secs % 3600) / 60);
    const remSecs = secs % 60;

    const pad = (n: number) => n.toString().padStart(2, '0');
    if (hours > 0) {
        return `${hours}:${pad(mins)}:${pad(remSecs)}`;
    }
    return `${pad(mins)}:${pad(remSecs)}`;
}

/**
 * Menghitung jarak (dalam meter) antara dua titik GPS menggunakan rumus Haversine.
 */
export function calculateDistanceMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371000; // Radius bumi dalam meter
  const toRad = (deg: number) => (deg * Math.PI) / 180;

  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

/**
 * Menghitung pace (detik/km) dari jarak (meter) dan waktu (detik).
 */
export function calculatePaceSecondsPerKm(
  distanceMeters: number,
  durationSeconds: number
): number | null {
  if (distanceMeters <= 1 || durationSeconds <= 0) {
    return null;
  }
  const km = distanceMeters / 1000;
  return durationSeconds / km;
}