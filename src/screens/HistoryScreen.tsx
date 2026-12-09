import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { RunSession } from '../types';
import { deleteRunSession, getRunSessions } from '../storage/database';
import { formatDuration, formatPace } from '../utils/pace';

interface HistoryScreenProps {
  isActive: boolean;
}

export default function HistoryScreen({ isActive }: HistoryScreenProps) {
  const [sessions, setSessions] = useState<RunSession[]>([]);

  const loadSessions = useCallback(async () => {
    const data = await getRunSessions();
    setSessions(data);
  }, []);

  // Muat ulang data setiap kali tab Riwayat dibuka
  useEffect(() => {
    if (isActive) {
      loadSessions();
    }
  }, [isActive, loadSessions]);

  const confirmDelete = (id: number) => {
    Alert.alert(
      'Hapus Sesi?',
      'Data sesi lari ini akan dihapus permanen dari perangkat.',
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Hapus',
          style: 'destructive',
          onPress: async () => {
            await deleteRunSession(id);
            loadSessions();
          },
        },
      ]
    );
  };

  const formatDate = (timestamp: number) => {
    const d = new Date(timestamp);
    return d.toLocaleDateString('id-ID', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Riwayat Lari</Text>

      <FlatList
        data={sessions}
        keyExtractor={(item) => item.id.toString()}
        contentContainerStyle={sessions.length === 0 ? styles.emptyContainer : styles.listContent}
        ListEmptyComponent={
          <Text style={styles.emptyText}>
            Belum ada sesi lari tersimpan.{'\n'}Mulai lari dari tab Tracker.
          </Text>
        }
        renderItem={({ item }) => (
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <Text style={styles.dateText}>{formatDate(item.startedAt)}</Text>
              <TouchableOpacity onPress={() => confirmDelete(item.id)}>
                <Text style={styles.deleteText}>Hapus</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.metricsRow}>
              <View style={styles.metric}>
                <Text style={styles.metricLabel}>JARAK</Text>
                <Text style={styles.metricValue}>
                  {(item.distanceMeters / 1000).toFixed(2)} km
                </Text>
              </View>
              <View style={styles.metric}>
                <Text style={styles.metricLabel}>DURASI</Text>
                <Text style={styles.metricValue}>
                  {formatDuration(item.durationSeconds)}
                </Text>
              </View>
              <View style={styles.metric}>
                <Text style={styles.metricLabel}>AVG PACE</Text>
                <Text style={styles.metricValue}>
                  {formatPace(item.avgPaceSecondsPerKm)}
                </Text>
              </View>
            </View>

            <Text style={styles.targetText}>
              Target: {formatPace(item.targetMinPace)} – {formatPace(item.targetMaxPace)} /km
            </Text>
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0F172A',
    paddingHorizontal: 20,
    paddingTop: 56,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: '#F8FAFC',
    textAlign: 'center',
    marginBottom: 20,
    letterSpacing: 1,
  },
  listContent: {
    paddingBottom: 24,
    gap: 12,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyText: {
    color: '#94A3B8',
    fontSize: 15,
    textAlign: 'center',
    lineHeight: 22,
  },
  card: {
    backgroundColor: '#1E293B',
    borderRadius: 14,
    padding: 16,
    gap: 12,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  dateText: {
    color: '#CBD5E1',
    fontSize: 13,
    fontWeight: '600',
  },
  deleteText: {
    color: '#F87171',
    fontSize: 13,
    fontWeight: '600',
  },
  metricsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  metric: {
    flex: 1,
  },
  metricLabel: {
    color: '#94A3B8',
    fontSize: 11,
    marginBottom: 2,
  },
  metricValue: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  targetText: {
    color: '#38BDF8',
    fontSize: 12,
    fontWeight: '500',
  },
});