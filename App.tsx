import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import TrackerScreen from './src/screens/TrackerScreen';
import HistoryScreen from './src/screens/HistoryScreen';

type TabName = 'tracker' | 'history';

export default function App() {
  const [activeTab, setActiveTab] = useState<TabName>('tracker');

  return (
    <View style={styles.root}>
      <StatusBar style="light" />

      <View style={styles.content}>
        <View style={[styles.screenWrapper, activeTab !== 'tracker' && styles.hidden]}>
          <TrackerScreen />
        </View>
        <View style={[styles.screenWrapper, activeTab !== 'history' && styles.hidden]}>
          <HistoryScreen isActive={activeTab === 'history'} />
        </View>
      </View>

      <View style={styles.tabBar}>
        <TouchableOpacity
          style={styles.tabItem}
          onPress={() => setActiveTab('tracker')}
        >
          <Text style={[styles.tabText, activeTab === 'tracker' && styles.tabTextActive]}>
            Tracker
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.tabItem}
          onPress={() => setActiveTab('history')}
        >
          <Text style={[styles.tabText, activeTab === 'history' && styles.tabTextActive]}>
            Riwayat
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#0F172A',
  },
  content: {
    flex: 1,
  },
  screenWrapper: {
    flex: 1,
  },
  hidden: {
    display: 'none',
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: '#1E293B',
    borderTopWidth: 1,
    borderTopColor: '#334155',
    paddingBottom: 20,
    paddingTop: 12,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
  },
  tabText: {
    color: '#94A3B8',
    fontSize: 14,
    fontWeight: '600',
  },
  tabTextActive: {
    color: '#10B981',
    fontWeight: '700',
  },
});