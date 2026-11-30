import { useQueries, useQuery } from '@tanstack/react-query'
import { alertService, auditService, deviceService, eventService, healthService, tripService } from '../api/services'
import type { AlertStatus, EventType, Severity, TripStatus } from '../types'

export const keys = {
  health: ['health'] as const, devices: ['devices'] as const, trips: ['trips'] as const,
  alerts: ['alerts'] as const, events: ['events'] as const, audit: ['audit'] as const,
  latest: (id: string) => ['latest', id] as const, trip: (id: string) => ['trip', id] as const,
}
export const useHealth = () => useQuery({ queryKey: keys.health, queryFn: healthService.check, refetchInterval: 15_000, retry: 1 })
export const useDevices = () => useQuery({ queryKey: keys.devices, queryFn: deviceService.list })
export const useTrips = (status?: TripStatus) => useQuery({ queryKey: [...keys.trips, status || 'all'], queryFn: () => tripService.list(status) })
export const useTripDetails = (ids: string[]) => useQueries({ queries: ids.map(id => ({ queryKey: keys.trip(id), queryFn: () => tripService.detail(id), staleTime: 30_000 })) })
export const useAlerts = (status?: AlertStatus, severity?: Severity) => useQuery({ queryKey: [...keys.alerts, status || 'all', severity || 'all'], queryFn: () => alertService.list({ status, severity }) })
export const useEvents = (type?: EventType) => useQuery({ queryKey: [...keys.events, type || 'all'], queryFn: () => eventService.list(type ? { type } : {}) })
export const useAudit = (entity?: string) => useQuery({ queryKey: [...keys.audit, entity || 'all'], queryFn: () => auditService.list({ entity, limit: 500 }) })
export const useLatestTelemetry = (ids: string[]) => useQueries({ queries: ids.map(id => ({ queryKey: keys.latest(id), queryFn: () => deviceService.latest(id), retry: false, refetchInterval: 15_000 })) })
