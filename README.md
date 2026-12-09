# RitMe (Pace Tracker)

Aplikasi Android berbasis React Native (Expo) untuk melacak **Current Pace** secara *real-time* saat jogging tanpa memerlukan smartwatch.

## Latar Belakang
Aplikasi pelacak lari populer umumnya hanya menampilkan *average pace* secara gratis, sementara pemantauan *current pace* secara langsung biasanya bergantung pada smartwatch. **RitMe** hadir untuk menjaga ritme lari tetap berada di rentang target melalui umpan balik getaran (*haptic/vibration*) dan notifikasi di latar belakang.

## Fitur Utama (Target MVP)
- **Real-time Current Pace:** Pelacakan pace dengan filter akurasi GPS dan *rolling average smoothing*.
- **Background Tracking:** Tetap berjalan melalui Android Foreground Service saat layar mati atau aplikasi ditutup.
- **Smart Pace Alert (Anti-Spam):** Menggunakan logika *Grace Period*, *One-Shot/Re-arm* (*hysteresis*), dan *Walking Cutoff* agar tidak mengganggu saat kelelahan atau berhenti mendadak.
- **Penyimpanan Lokal:** Preferensi target pace tersimpan otomatis (`expo-sqlite/kv-store`) dan riwayat sesi lari tersimpan terstruktur (`expo-sqlite`).

## Tech Stack
- **Framework:** React Native + Expo (TypeScript)
- **Local Storage:** `expo-sqlite` & `expo-sqlite/kv-store`
- **Location & Background:** `expo-location`, `expo-task-manager`
- **Feedback:** `expo-notifications`, `expo-haptics`

## Struktur Proyek
```text
src/
├── types/      # Definisi tipe TypeScript
├── utils/      # Fungsi utilitas murni (Haversine, konversi pace & durasi)
├── storage/    # Lapisan database SQLite & Key-Value store
├── services/   # Engine GPS, smoothing, dan state machine notifikasi
└── screens/    # Antarmuka pengguna (UI)