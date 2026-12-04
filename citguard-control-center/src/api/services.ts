import { api } from './client'
import type { Alert, AlertStatus, AuditLog, AuditVerification, AuthSession, AuthUser, Device, DeviceEvent, DeviceStatusLog, EventType, Health, RoutePoint, Severity, Telemetry, Trip, TripReport, TripStatus } from '../types'

const get = async <T>(url: string, params?: Record<string, unknown>) => (await api.get<T>(url, { params })).data

export const healthService = { check: () => get<Health>('/health') }
export const authService = {
  login: async (username: string, password: string) => (await api.post<AuthSession>('/auth/login', { username, password })).data,
  refresh: async () => (await api.post<AuthSession>('/auth/refresh')).data,
  logout: async () => { await api.post('/auth/logout') },
  me: () => get<AuthUser>('/auth/me'),
}
export const deviceService = {
  list: () => get<Device[]>('/devices'),
  create: async (payload: FormData) => (await api.post<Device>('/devices', payload)).data,
  latest: (id: string) => get<Telemetry>(`/devices/${encodeURIComponent(id)}/latest`),
  statusLog: (id: string) => get<DeviceStatusLog[]>(`/devices/${encodeURIComponent(id)}/status-log`),
}
export const tripService = {
  list: (status?: TripStatus) => get<Trip[]>('/trips', status ? { status } : undefined),
  detail: (id: string) => get<Trip>(`/trips/${encodeURIComponent(id)}`),
  telemetry: (id: string) => get<Telemetry[]>(`/trips/${encodeURIComponent(id)}/telemetry`), events: (id: string) => get<DeviceEvent[]>(`/trips/${encodeURIComponent(id)}/events`),
  report: (id: string) => get<TripReport>(`/trips/${encodeURIComponent(id)}/report`), updateStatus: async (id: string, status: Exclude<TripStatus, 'planned'>) => (await api.patch<Trip>(`/trips/${encodeURIComponent(id)}/status`, { status })).data,
  updateRoute: async (id: string, route_points: Array<Pick<RoutePoint, 'lat' | 'lon'> & { place_name?: string | null }>) => (await api.put<{ trip_id: string; device_id: string; status: TripStatus; route_points: RoutePoint[] }>(`/trips/${encodeURIComponent(id)}/route`, { route_points })).data,
  create: async (payload: {
    device_id: string
    origin: { name: string; lat: number; lon: number }
    destination: { name: string; lat: number; lon: number }
    route_tolerance_m?: number
    activate_now?: boolean
  }) => (await api.post<Trip>('/trips', payload)).data,
}
export const eventService = {
  list: (filters: { device_id?: string; trip_id?: string; type?: EventType } = {}) => get<DeviceEvent[]>('/events', filters),
}
export const alertService = {
  list: (filters: { status?: AlertStatus; severity?: Severity } = {}) => get<Alert[]>('/alerts', filters),
  update: async (id: number, status: Extract<AlertStatus, 'acknowledged' | 'resolved'>, acknowledged_by = 'Operator') => (await api.patch<Alert>(`/alerts/${id}`, { status, acknowledged_by })).data,
}
export const auditService = {
  list: (filters: { entity?: string; limit?: number } = {}) => get<AuditLog[]>('/audit-log', filters),
  verify: () => get<AuditVerification>('/audit-log/verify'),
}