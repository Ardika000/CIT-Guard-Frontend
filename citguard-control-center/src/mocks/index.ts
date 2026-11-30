import type { DailyMetric, Officer } from '../types'

/* TODO(BACKEND): Ganti dengan GET /api/officers ketika endpoint tersedia. */
export const mockOfficers: Officer[] = [
  { officer_id: 1, rfid_uid: 'A3F1229C', name: 'Budi Santoso', role: 'custodian', active: true },
  { officer_id: 2, rfid_uid: 'B47D10E2', name: 'Andi Pratama', role: 'driver', active: true },
  { officer_id: 3, rfid_uid: 'C9028F31', name: 'Rizky Hidayat', role: 'guard', active: true },
]

/* TODO(BACKEND): Ganti dengan endpoint agregasi telemetri harian. Nilai ini hanya untuk kartu grafik. */
export const mockDailyMetrics: DailyMetric[] = [
  { date: '25/11', distanceKm: 426, trips: 9 }, { date: '26/11', distanceKm: 512, trips: 8 },
  { date: '27/11', distanceKm: 594, trips: 11 }, { date: '28/11', distanceKm: 548, trips: 9 },
  { date: '29/11', distanceKm: 621, trips: 12 }, { date: '30/11', distanceKm: 566, trips: 9 },
  { date: '01/12', distanceKm: 638, trips: 12 },
]

/* TODO(BACKEND): UI settings belum memiliki endpoint baca/tulis. */
export const mockSettings = { refreshSeconds: 15, criticalSound: true, desktopNotification: true, timezone: 'Asia/Jakarta' }
