import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { io } from 'socket.io-client'
import type { Alert, Device, DeviceEvent, SocketEventMap, Trip } from '../types'
import { keys } from './useQueries'
import { useAuth } from './useAuth'

type Toast = { id: number; title: string; message: string }
type SocketContextValue = { connected: boolean; reconnecting: boolean; toasts: Toast[]; dismiss: (id: number) => void }
const SocketContext = createContext<SocketContextValue>({ connected: false, reconnecting: false, toasts: [], dismiss: () => undefined })

export function SocketProvider({ children }: { children: ReactNode }) {
  const client = useQueryClient(); const auth = useAuth()
  const [connected, setConnected] = useState(false); const [reconnecting, setReconnecting] = useState(false); const [toasts, setToasts] = useState<Toast[]>([])
  const dismiss = useCallback((id: number) => setToasts(v => v.filter(t => t.id !== id)), [])
  useEffect(() => {
    if (!auth.token) { setConnected(false); setReconnecting(false); return }
    const socket = io(import.meta.env.VITE_SOCKET_URL || 'http://localhost:3001', {
      auth: { token: auth.token }, withCredentials: true,
      reconnection: true, reconnectionAttempts: Infinity, reconnectionDelay: 1000, reconnectionDelayMax: 8000,
    })
    socket.on('connect', () => { setConnected(true); setReconnecting(false) })
    socket.on('disconnect', () => setConnected(false))
    socket.on('connect_error', () => { setConnected(false); setReconnecting(false) })
    socket.io.on('reconnect_attempt', () => setReconnecting(true))
    socket.on('telemetry', (data: SocketEventMap['telemetry']) => {
      client.setQueryData(keys.latest(data.device_id), data)
      client.setQueriesData<Device[]>({ queryKey: keys.devices }, old => old?.map(d => d.device_id === data.device_id ? { ...d, last_seen: data.received_at || data.device_ts, status: 'online' } : d))
    })
    socket.on('device_status', (data: SocketEventMap['device_status']) => client.setQueriesData<Device[]>({ queryKey: keys.devices }, old => old?.map(d => d.device_id === data.device_id ? { ...d, status: data.status, last_seen: data.received_at } : d)))
    socket.on('event', (data: DeviceEvent) => client.setQueriesData<DeviceEvent[]>({ queryKey: keys.events }, old => old ? [data, ...old.filter(e => e.id !== data.id)] : [data]))
    socket.on('alert', (data: Alert) => {
      client.setQueriesData<Alert[]>({ queryKey: keys.alerts }, old => old ? [data, ...old.filter(a => a.id !== data.id)] : [data])
      if (data.severity === 'critical') { const id = Date.now(); setToasts(v => [...v, { id, title: 'Alert kritis baru', message: `${data.device_id} · ${data.message}` }]); window.setTimeout(() => dismiss(id), 7000) }
    })
    socket.on('alert_update', (data: Alert) => client.setQueriesData<Alert[]>({ queryKey: keys.alerts }, old => old?.map(a => a.id === data.id ? data : a)))
    socket.on('trip_status', (data: Trip) => { client.setQueriesData<Trip[]>({ queryKey: keys.trips }, old => old?.map(t => t.trip_id === data.trip_id ? data : t)); client.invalidateQueries({ queryKey: keys.trip(data.trip_id) }) })
    socket.on('trip_route', (data: SocketEventMap['trip_route']) => client.invalidateQueries({ queryKey: keys.trip(data.trip_id) }))
    socket.on('trip_stop', (data: SocketEventMap['trip_stop']) => client.invalidateQueries({ queryKey: keys.trip(data.trip_id) }))
    return () => { socket.removeAllListeners(); socket.disconnect() }
  }, [auth.token, client, dismiss])
  return <SocketContext.Provider value={{ connected, reconnecting, toasts, dismiss }}>{children}</SocketContext.Provider>
}
export const useSocket = () => useContext(SocketContext)
