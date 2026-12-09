import React, { useEffect, useRef, useState } from 'react';
import {
  Alert,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import * as Location from 'expo-location';
import { PaceZoneStatus, TargetPace } from '../types';
import {
  DEFAULT_TARGET_PACE,
  loadTargetPace,
  saveTargetPace,
} from '../storage/preferences';
import { saveRunSession } from '../storage/database';
import {
  startBackgroundTracking,
  stopBackgroundTracking,
  subscribeToTracking,
} from '../services/backgroundLocationTask';
import {
  calculatePaceSecondsPerKm,
  formatDuration,
  formatPace,
} from '../utils/pace';

const PACE_STEP_SECONDS = 1;

interface PaceControlRowProps {
  label: string;
  valueSeconds: number;
  disabled: boolean;
  onChangeSeconds: (nextSeconds: number) => void;
}

function PaceControlRow({
  label,
  valueSeconds,
  disabled,
  onChangeSeconds,
}: PaceControlRowProps) {
  const formatMin = (sec: number) => Math.floor(sec / 60).toString();
  const formatSec = (sec: number) => (sec % 60).toString().padStart(2, '0');

  const [minText, setMinText] = useState(formatMin(valueSeconds));
  const [secText, setSecText] = useState(formatSec(valueSeconds));

  // Sinkronkan tampilan kotak input setiap kali nilai valid berubah
  useEffect(() => {
    setMinText(formatMin(valueSeconds));
    setSecText(formatSec(valueSeconds));
  }, [valueSeconds]);

  const commitValue = () => {
    const m = parseInt(minText, 10);
    const s = parseInt(secText, 10);

    // Tolak jika kosong atau detik di luar rentang 0-59
    if (Number.isNaN(m) || Number.isNaN(s) || s < 0 || s > 59) {
      setMinText(formatMin(valueSeconds));
      setSecText(formatSec(valueSeconds));
      return;
    }

    onChangeSeconds(m * 60 + s);
    // Kembalikan sementara; jika validasi di parent lolos, useEffect akan memperbarui
    setMinText(formatMin(valueSeconds));
    setSecText(formatSec(valueSeconds));
  };

  return (
    <View style={styles.targetRow}>
      <Text style={styles.targetName}>{label}</Text>
      <View style={styles.stepper}>
        <TouchableOpacity
          style={styles.stepBtn}
          onPress={() => onChangeSeconds(valueSeconds - PACE_STEP_SECONDS)}
          disabled={disabled}
        >
          <Text style={styles.stepBtnText}>-</Text>
        </TouchableOpacity>

        <View style={styles.timeInputGroup}>
          <TextInput
            style={styles.timePartInput}
            value={minText}
            onChangeText={(v) => setMinText(v.replace(/[^0-9]/g, ''))}
            onEndEditing={commitValue}
            editable={!disabled}
            keyboardType="number-pad"
            maxLength={2}
            selectTextOnFocus
          />
          <Text style={styles.colon}>:</Text>
          <TextInput
            style={styles.timePartInput}
            value={secText}
            onChangeText={(v) => setSecText(v.replace(/[^0-9]/g, ''))}
            onEndEditing={commitValue}
            editable={!disabled}
            keyboardType="number-pad"
            maxLength={2}
            selectTextOnFocus
          />
        </View>

        <TouchableOpacity
          style={styles.stepBtn}
          onPress={() => onChangeSeconds(valueSeconds + PACE_STEP_SECONDS)}
          disabled={disabled}
        >
          <Text style={styles.stepBtnText}>+</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

export default function TrackerScreen() {
  const [targetPace, setTargetPace] = useState<TargetPace>(DEFAULT_TARGET_PACE);
  const [isRunning, setIsRunning] = useState(false);
  const [currentPace, setCurrentPace] = useState<number | null>(null);
  const [distanceMeters, setDistanceMeters] = useState(0);
  const [durationSeconds, setDurationSeconds] = useState(0);
  const [zone, setZone] = useState<PaceZoneStatus>('IDLE');

  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const startedAtRef = useRef<number>(0);

  useEffect(() => {
    loadTargetPace().then(setTargetPace);

    const unsubscribe = subscribeToTracking((snap) => {
      setIsRunning(snap.isRunning);
      setCurrentPace(snap.currentPaceSecondsPerKm);
      setDistanceMeters(snap.distanceMeters);
      setZone(snap.zone);
      startedAtRef.current = snap.startedAt;
    });

    return () => {
      unsubscribe();
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  useEffect(() => {
    if (isRunning && startedAtRef.current > 0) {
      timerRef.current = setInterval(() => {
        setDurationSeconds(Math.floor((Date.now() - startedAtRef.current) / 1000));
      }, 1000);
    } else {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      setDurationSeconds(0);
    }

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isRunning]);

  const setTargetValue = (key: keyof TargetPace, nextSeconds: number) => {
    if (isRunning) return;

    setTargetPace((prev) => {
      const next = { ...prev, [key]: nextSeconds };
      if (next.minSecondsPerKm < 120) return prev; // Minimal 2:00 /km
      if (next.minSecondsPerKm >= next.maxSecondsPerKm) return prev;
      if (next.maxSecondsPerKm >= next.walkingCutoffSecondsPerKm) return prev;
      if (next.walkingCutoffSecondsPerKm > 1800) return prev; // Maksimal 30:00 /km

      saveTargetPace(next);
      return next;
    });
  };

  const handleStart = async () => {
    const fg = await Location.requestForegroundPermissionsAsync();
    if (fg.status !== 'granted') {
      Alert.alert(
        'Izin Lokasi Diperlukan',
        'RitMe membutuhkan akses GPS untuk menghitung current pace Anda.'
      );
      return;
    }

    const bg = await Location.requestBackgroundPermissionsAsync();
    if (bg.status !== 'granted') {
      Alert.alert(
        'Izin Lokasi Latar Belakang',
        'Aktifkan izin lokasi "Izinkan sepanjang waktu" agar RitMe tetap berjalan saat layar dimatikan.'
      );
      return;
    }

    await startBackgroundTracking(targetPace);
  };

  const handleStop = async () => {
    // 1. Hentikan timer & paksa reset angka durasi ke 00:00 lebih dulu
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    const fallbackStart = startedAtRef.current;
    startedAtRef.current = 0;
    setDurationSeconds(0);
    setIsRunning(false);

    // 2. Hentikan background service & simpan sesi
    try {
      const finalSnap = await stopBackgroundTracking();
      const sessionStart = finalSnap.startedAt || fallbackStart;
      const endedAt = Date.now();
      const finalDuration =
        sessionStart > 0 ? Math.floor((endedAt - sessionStart) / 1000) : 0;
      const avgPace = calculatePaceSecondsPerKm(
        finalSnap.distanceMeters,
        finalDuration
      );

      if (finalDuration >= 5) {
        await saveRunSession({
          startedAt: sessionStart,
          endedAt,
          durationSeconds: finalDuration,
          distanceMeters: finalSnap.distanceMeters,
          avgPaceSecondsPerKm: avgPace,
          targetMinPace: targetPace.minSecondsPerKm,
          targetMaxPace: targetPace.maxSecondsPerKm,
        });

        Alert.alert(
          'Sesi Disimpan',
          `Jarak: ${(finalSnap.distanceMeters / 1000).toFixed(2)} km\nDurasi: ${formatDuration(finalDuration)}\nAvg Pace: ${formatPace(avgPace)} /km`
        );
      }
    } catch (err) {
      console.warn('Gagal menghentikan background tracking:', err);
    }
  };

  const avgPace = calculatePaceSecondsPerKm(distanceMeters, durationSeconds);

  return (
    <View style={styles.container}>
      <Text style={styles.title}>RitMe</Text>

      {/* Zona & Current Pace */}
      <View style={styles.paceCard}>
        <Text style={styles.zoneBadge}>{zone.replace('_', ' ')}</Text>
        <Text style={styles.paceValue}>{formatPace(currentPace)}</Text>
        <Text style={styles.paceUnit}>min / km</Text>
      </View>

      {/* Statistik Sesi */}
      <View style={styles.statsRow}>
        <View style={styles.statBox}>
          <Text style={styles.statLabel}>DURASI</Text>
          <Text style={styles.statValue}>{formatDuration(durationSeconds)}</Text>
        </View>
        <View style={styles.statBox}>
          <Text style={styles.statLabel}>JARAK</Text>
          <Text style={styles.statValue}>{(distanceMeters / 1000).toFixed(2)} km</Text>
        </View>
        <View style={styles.statBox}>
          <Text style={styles.statLabel}>AVG PACE</Text>
          <Text style={styles.statValue}>{formatPace(avgPace)}</Text>
        </View>
      </View>

      {/* Pengaturan Target Pace */}
      <View style={[styles.targetCard, isRunning && styles.disabledCard]}>
        <Text style={styles.sectionLabel}>Target Pace & Walking Cutoff</Text>

        <PaceControlRow
          label="Tercepat (Min)"
          valueSeconds={targetPace.minSecondsPerKm}
          disabled={isRunning}
          onChangeSeconds={(val) => setTargetValue('minSecondsPerKm', val)}
        />
        <PaceControlRow
          label="Terlambat (Max)"
          valueSeconds={targetPace.maxSecondsPerKm}
          disabled={isRunning}
          onChangeSeconds={(val) => setTargetValue('maxSecondsPerKm', val)}
        />
        <PaceControlRow
          label="Batas Jalan"
          valueSeconds={targetPace.walkingCutoffSecondsPerKm}
          disabled={isRunning}
          onChangeSeconds={(val) => setTargetValue('walkingCutoffSecondsPerKm', val)}
        />
      </View>

      {/* Tombol Start / Stop */}
      <TouchableOpacity
        style={[styles.mainBtn, isRunning ? styles.stopBtn : styles.startBtn]}
        onPress={isRunning ? handleStop : handleStart}
      >
        <Text style={styles.mainBtnText}>{isRunning ? 'STOP & SIMPAN' : 'MULAI LARI'}</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0F172A',
    paddingHorizontal: 20,
    paddingTop: 56,
    paddingBottom: 32,
    justifyContent: 'space-between',
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: '#F8FAFC',
    textAlign: 'center',
    letterSpacing: 1,
  },
  paceCard: {
    alignItems: 'center',
    paddingVertical: 20,
  },
  zoneBadge: {
    fontSize: 13,
    fontWeight: '700',
    color: '#38BDF8',
    letterSpacing: 1.5,
    marginBottom: 4,
  },
  paceValue: {
    fontSize: 76,
    fontWeight: '800',
    color: '#FFFFFF',
    fontVariant: ['tabular-nums'],
  },
  paceUnit: {
    fontSize: 14,
    color: '#94A3B8',
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: '#1E293B',
    borderRadius: 14,
    padding: 16,
  },
  statBox: {
    alignItems: 'center',
    flex: 1,
  },
  statLabel: {
    fontSize: 11,
    color: '#94A3B8',
    marginBottom: 4,
  },
  statValue: {
    fontSize: 18,
    fontWeight: '700',
    color: '#F8FAFC',
    fontVariant: ['tabular-nums'],
  },
  targetCard: {
    backgroundColor: '#1E293B',
    borderRadius: 14,
    padding: 16,
    gap: 12,
  },
  disabledCard: {
    opacity: 0.5,
  },
  sectionLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#CBD5E1',
    marginBottom: 4,
  },
  targetRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  targetName: {
    fontSize: 14,
    color: '#E2E8F0',
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  stepBtn: {
    width: 34,
    height: 34,
    borderRadius: 8,
    backgroundColor: '#334155',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBtnText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '700',
  },
  timeInputGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0F172A',
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  timePartInput: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
    width: 26,
    paddingVertical: 2,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  colon: {
    color: '#94A3B8',
    fontSize: 16,
    fontWeight: '700',
  },
  mainBtn: {
    paddingVertical: 18,
    borderRadius: 14,
    alignItems: 'center',
  },
  startBtn: {
    backgroundColor: '#10B981',
  },
  stopBtn: {
    backgroundColor: '#EF4444',
  },
  mainBtnText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: 1,
  },
});