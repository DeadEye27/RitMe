import * as SQLite from 'expo-sqlite';
import { RunSession } from '../types';

const DB_NAME = 'ritme.db';
let dbInstance: SQLite.SQLiteDatabase | null = null;

/**
 * Membuka koneksi database (singleton) dan memastikan tabel tersedia.
 */
async function getDb(): Promise<SQLite.SQLiteDatabase> {
  if (!dbInstance) {
    dbInstance = await SQLite.openDatabaseAsync(DB_NAME);
    await dbInstance.execAsync(`
      CREATE TABLE IF NOT EXISTS sessions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        started_at INTEGER NOT NULL,
        ended_at INTEGER NOT NULL,
        duration_seconds INTEGER NOT NULL,
        distance_meters REAL NOT NULL,
        avg_pace_seconds_per_km REAL,
        target_min_pace INTEGER NOT NULL,
        target_max_pace INTEGER NOT NULL
      );
    `);
  }
  return dbInstance;
}

/**
 * Menyimpan satu sesi lari yang sudah selesai ke SQLite.
 */
export async function saveRunSession(session: Omit<RunSession, 'id'>): Promise<number> {
  const db = await getDb();
  const result = await db.runAsync(
    `INSERT INTO sessions (
      started_at,
      ended_at,
      duration_seconds,
      distance_meters,
      avg_pace_seconds_per_km,
      target_min_pace,
      target_max_pace
    ) VALUES (?, ?, ?, ?, ?, ?, ?);`,
    [
      session.startedAt,
      session.endedAt,
      session.durationSeconds,
      session.distanceMeters,
      session.avgPaceSecondsPerKm,
      session.targetMinPace,
      session.targetMaxPace,
    ]
  );
  return result.lastInsertRowId;
}

/**
 * Mengambil seluruh riwayat sesi lari, diurutkan dari yang paling baru.
 */
export async function getRunSessions(): Promise<RunSession[]> {
  const db = await getDb();
  return db.getAllAsync<RunSession>(`
    SELECT
      id,
      started_at AS startedAt,
      ended_at AS endedAt,
      duration_seconds AS durationSeconds,
      distance_meters AS distanceMeters,
      avg_pace_seconds_per_km AS avgPaceSecondsPerKm,
      target_min_pace AS targetMinPace,
      target_max_pace AS targetMaxPace
    FROM sessions
    ORDER BY started_at DESC;
  `);
}

/**
 * Menghapus satu sesi lari berdasarkan ID.
 */
export async function deleteRunSession(id: number): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM sessions WHERE id = ?;', [id]);
}