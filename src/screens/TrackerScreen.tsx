import React, { useEffect, useRef, useState } from 'react';
import {
  Alert,
  StyleSheet,
  Text,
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
import { PaceCalculator } from '../services/paceCalculator';
import { PaceAlertEngine } from '../services/paceAlertEngine';
import { triggerPaceFeedback } from '../services/feedback';
import {
  calculatePaceSecondsPerKm,
  formatDuration,
  formatPace,
} from '../utils/pace';

const PACE_STEP_SECONDS = 5;

export default function TrackerScreen() {
  const [targetPace, setTargetPace] = useState<TargetPace>(DEFAULT_TARGET_PACE);
  const [isRunning, setIsRunning] = useState(false);
  const [currentPace, setCurrentPace] = useState<number | null>(null);
  const [distanceMeters, setDistanceMeters] = useState(0);
  const [durationSeconds, setDurationSeconds] = useState(0);
  const [zone, setZone] = useState<PaceZoneStatus>('IDLE');

  // Ref untuk menyimpan instance engine & resource tanpa memicu re-render
  const calculatorRef = useRef(new PaceCalculator());
  const alertEngineRef = useRef(new PaceAlertEngine());
  const locationSubRef = useRef<Location.LocationSubscription | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const startedAtRef = useRef<number>(0);

  // Muat preferensi terakhir saat layar pertama kali dibuka
  useEffect(() => {
    loadTargetPace().then(setTargetPace);

    return () => {
      locationSubRef.current?.remove();
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  const updateTarget = (key: keyof TargetPace, delta: number) => {
    if (isRunning) return; // Kunci pengaturan saat sedang berlari

    setTargetPace((prev) => {
      const next = { ...prev, [key]: prev[key] + delta };
      // Validasi batas agar tidak saling tumpang tindih
      if (next.minSecondsPerKm < 120) return prev; // Minimal 2:00 /km
      if (next.minSecondsPerKm >= next.maxSecondsPerKm) return prev;
      if (next.maxSecondsPerKm >= next.walkingCutoffSecondsPerKm) return prev;

      saveTargetPace(next);
      return next;
    });
  };

  const handleStart = async () => {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert(
        'Izin Lokasi Diperlukan',
        'RitMe membutuhkan akses GPS untuk menghitung current pace Anda.'
      );
      return;
    }

    calculatorRef.current.reset();
    alertEngineRef.current.reset();
    setCurrentPace(null);
    setDistanceMeters(0);
    setDurationSeconds(0);
    setZone('IDLE');

    const now = Date.now();
    startedAtRef.current = now;
    setIsRunning(true);

    // Timer durasi setiap 1 detik
    timerRef.current = setInterval(() => {
      setDurationSeconds(Math.floor((Date.now() - startedAtRef.current) / 1000));
    }, 1000);

    // Ambil snapshot targetPace saat mulai lari
    const activeTarget = targetPace;

    locationSubRef.current = await Location.watchPositionAsync(
      {
        accuracy: Location.Accuracy.BestForNavigation,
        timeInterval: 1000,
        distanceInterval: 1,
      },
      (loc) => {
        const result = calculatorRef.current.addPoint({
          latitude: loc.coords.latitude,
          longitude: loc.coords.longitude,
          timestamp: loc.timestamp,
          accuracy: loc.coords.accuracy,
          speed: loc.coords.speed,
        });

        setCurrentPace(result.currentPaceSecondsPerKm);
        setDistanceMeters(result.totalDistanceMeters);

        const evaluation = alertEngineRef.current.evaluate(
          result.currentPaceSecondsPerKm,
          activeTarget,
          loc.timestamp
        );
        setZone(evaluation.zone);

        if (evaluation.action !== 'NONE') {
          triggerPaceFeedback(evaluation.action);
        }
      }
    );
  };

  const handleStop = async () => {
    locationSubRef.current?.remove();
    locationSubRef.current = null;
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }

    const endedAt = Date.now();
    const finalDuration = Math.floor((endedAt - startedAtRef.current) / 1000);
    const avgPace = calculatePaceSecondsPerKm(distanceMeters, finalDuration);

    setIsRunning(false);
    setZone('IDLE');

    // Simpan ke SQLite jika durasi minimal 5 detik
    if (finalDuration >= 5) {
      await saveRunSession({
        startedAt: startedAtRef.current,
        endedAt,
        durationSeconds: finalDuration,
        distanceMeters,
        avgPaceSecondsPerKm: avgPace,
        targetMinPace: targetPace.minSecondsPerKm,
        targetMaxPace: targetPace.maxSecondsPerKm,
      });

      Alert.alert(
        'Sesi Disimpan',
        `Jarak: ${(distanceMeters / 1000).toFixed(2)} km\nDurasi: ${formatDuration(finalDuration)}\nAvg Pace: ${formatPace(avgPace)} /km`
      );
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

        <View style={styles.targetRow}>
          <Text style={styles.targetName}>Tercepat (Min)</Text>
          <View style={styles.stepper}>
            <TouchableOpacity
              style={styles.stepBtn}
              onPress={() => updateTarget('minSecondsPerKm', -PACE_STEP_SECONDS)}
              disabled={isRunning}
            >
              <Text style={styles.stepBtnText}>-</Text>
            </TouchableOpacity>
            <Text style={styles.targetVal}>{formatPace(targetPace.minSecondsPerKm)}</Text>
            <TouchableOpacity
              style={styles.stepBtn}
              onPress={() => updateTarget('minSecondsPerKm', PACE_STEP_SECONDS)}
              disabled={isRunning}
            >
              <Text style={styles.stepBtnText}>+</Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.targetRow}>
          <Text style={styles.targetName}>Terlambat (Max)</Text>
          <View style={styles.stepper}>
            <TouchableOpacity
              style={styles.stepBtn}
              onPress={() => updateTarget('maxSecondsPerKm', -PACE_STEP_SECONDS)}
              disabled={isRunning}
            >
              <Text style={styles.stepBtnText}>-</Text>
            </TouchableOpacity>
            <Text style={styles.targetVal}>{formatPace(targetPace.maxSecondsPerKm)}</Text>
            <TouchableOpacity
              style={styles.stepBtn}
              onPress={() => updateTarget('maxSecondsPerKm', PACE_STEP_SECONDS)}
              disabled={isRunning}
            >
              <Text style={styles.stepBtnText}>+</Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.targetRow}>
          <Text style={styles.targetName}>Batas Jalan</Text>
          <View style={styles.stepper}>
            <TouchableOpacity
              style={styles.stepBtn}
              onPress={() => updateTarget('walkingCutoffSecondsPerKm', -15)}
              disabled={isRunning}
            >
              <Text style={styles.stepBtnText}>-</Text>
            </TouchableOpacity>
            <Text style={styles.targetVal}>
              {formatPace(targetPace.walkingCutoffSecondsPerKm)}
            </Text>
            <TouchableOpacity
              style={styles.stepBtn}
              onPress={() => updateTarget('walkingCutoffSecondsPerKm', 15)}
              disabled={isRunning}
            >
              <Text style={styles.stepBtnText}>+</Text>
            </TouchableOpacity>
          </View>
        </View>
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
  targetVal: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
    minWidth: 48,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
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