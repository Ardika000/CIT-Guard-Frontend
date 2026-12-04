export type DeviceStatus = 'online' | 'offline'
export type TripStatus = 'planned' | 'active' | 'completed' | 'cancelled'
export type AlertStatus = 'open' | 'acknowledged' | 'resolved'
export type Severity = 'info' | 'warning' | 'critical'
export type EventType = 'rfid' | 'door_open' | 'door_close' | 'panic' | 'tamper' | 'shock'

export interface Health { status: 'ok'; time: string }
export interface AuthUser { id: number; username: string; display_name: string; role: 'admin' | 'operator' }
export interface AuthSession { access_token: string; expires_in: number; user: AuthUser }
export interface Device { device_id: string; name: string; device_type: string; vehicle_plate: string | null; manufacturer: string | null; model: string | null; serial_number: string | null; image_path: string | null; notes: string | null; status: DeviceStatus; last_seen: string | null; created_at: string }
export interface DeviceStatusLog { id: number; device_id: string; status: DeviceStatus; received_at: string }
export interface Telemetry { id: number; device_id: string; trip_id: string | null; seq: number; device_ts: string; received_at?: string; lat: number; lon: number; speed_kmh: number | null; gps_source: 'real' | 'sim' | null; doors: number[] | null; shock: boolean; buffered: boolean }
export interface Officer { officer_id: number; rfid_uid?: string; name: string; role: 'driver' | 'guard' | 'custodian'; active?: boolean }
export interface TripStop { stop_order: number; planned_bags: number; arrived_at: string | null; departed_at: string | null; location_id: number; name: string; type: 'atm' | 'branch' | 'bi' | 'depot'; lat: number; lon: number; radius_m: number }
export interface RoutePoint { point_order: number; place_name?: string | null; lat: number; lon: number }
export interface Trip { trip_id: string; device_id: string; status: TripStatus; route_tolerance_m: number; planned_start: string | null; started_at: string | null; ended_at: string | null; created_at: string; officers?: Officer[]; stops?: TripStop[]; route_points?: RoutePoint[] }
export interface DeviceEvent { id: number; device_id: string; trip_id: string | null; seq: number; device_ts: string; received_at: string; type: EventType; door: number | null; rfid_uid: string | null; buffered: boolean }
export interface Alert { id: number; device_id: string; trip_id: string | null; event_id: number | null; type: string; severity: Severity; message: string; status: AlertStatus; acknowledged_by: string | null; acknowledged_at: string | null; created_at: string }
export interface AuditLog { id: number; entity: string; entity_id: string; action: string; data: Record<string, unknown>; prev_hash: string | null; hash: string; created_at: string }
export interface AuditVerification { valid: boolean; checked: number; broken_at: number | null; reason?: string }
export interface TripReport { trip: Pick<Trip, 'trip_id' | 'device_id' | 'status' | 'started_at' | 'ended_at' | 'route_tolerance_m'> & { duration_s: number | null }; officers: Officer[]; summary: { distance_m: number; telemetry_count: number; buffered_count: number; max_buffer_delay_s: number; stops_visited: number; stops_planned: number; alerts_total: number; alerts_critical: number; offline_periods: number }; stops: Array<TripStop & { location: string; scanned_bags: Array<{ rfid_uid: string; label: string }>; bag_status: string; duration_s: number | null }>; event_counts: Record<string, number>; alerts: Alert[]; offline_periods: Array<{ from: string; to: string | null; duration_s: number | null }>; audit_chain: AuditVerification; generated_at: string }
export interface DailyMetric { date: string; distanceKm: number; trips: number }
export interface SocketEventMap { telemetry: Telemetry; event: DeviceEvent; device_status: { device_id: string; status: DeviceStatus; received_at: string }; alert: Alert; alert_update: Alert; trip_stop: { trip_id: string; stop_order: number; location: string; status: 'arrived' | 'departed'; at: string }; trip_status: Trip; trip_route: { trip_id: string } }
