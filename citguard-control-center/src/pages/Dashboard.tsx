
import { useMemo } from 'react'
import { useAlerts, useDevices, useEvents, useLatestTelemetry, useTripDetails, useTrips } from '../hooks/useQueries'
import type { Telemetry } from '../types'
import { FleetMap } from '../components/dashboard/FleetMap'
import { StatCard } from '../components/dashboard/StatCard'
import { ActiveTrips, ActivityList, CriticalAlerts, DeviceList } from '../components/dashboard/DashboardTables'
import { TelemetryChart } from '../components/dashboard/TelemetryChart'
import { ErrorState, LoadingBlock } from '../components/States'
import { AlertTriangle, Clock3, Radio, Route, Truck } from 'lucide-react'
import { useAuth } from '../hooks/useAuth'

export default function Dashboard() {
	const auth = useAuth()
	const devices = useDevices()
	const trips = useTrips()
	const alerts = useAlerts()
	const events = useEvents()
	const active = (trips.data || []).filter(trip => trip.status === 'active')
	const details = useTripDetails(active.map(trip => trip.trip_id))
	const latest = useLatestTelemetry((devices.data || []).map(device => device.device_id))
	const detailedTrips = useMemo(() => active.map((trip, index) => details[index]?.data || trip), [active, details])
	const telemetry = useMemo(() => Object.fromEntries((devices.data || []).map((device, index) => [device.device_id, latest[index]?.data as Telemetry | undefined])), [devices.data, latest])
	const openAlerts = (alerts.data || []).filter(alert => alert.status === 'open')
	const criticalAlerts = openAlerts.filter(alert => alert.severity === 'critical')
	const online = (devices.data || []).filter(device => device.status === 'online').length
	const activeVehicles = new Set(active.map(trip => trip.device_id)).size
	const loading = devices.isLoading || trips.isLoading || alerts.isLoading
	const now = new Date()
	const jakartaHour = Number(new Intl.DateTimeFormat('en-GB', { hour: '2-digit', hourCycle: 'h23', timeZone: 'Asia/Jakarta' }).format(now))
	const greeting = jakartaHour < 11 ? 'pagi' : jakartaHour < 15 ? 'siang' : jakartaHour < 18 ? 'sore' : 'malam'
	const today = new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Jakarta' }).format(now)
	const currentTime = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' }).format(now)

	return <div className="mx-auto max-w-[1680px] space-y-4 sm:space-y-5">
		<div className="space-y-4">
			<div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
				<div>
					<p className="text-[11px] font-semibold uppercase tracking-[.12em] text-blue-600">Ringkasan Operasional</p>
					<h2 className="mt-1 text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">Selamat {greeting}, {auth.user?.display_name || 'Operator'}</h2>
					<p className="mt-1 text-xs text-slate-500">Berikut kondisi operasional armada hari ini.</p>
				</div>
				<div className="flex items-center gap-2 text-[11px] text-slate-500"><Clock3 size={14} />{today} · {currentTime} WIB</div>
			</div>

			<div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
				{loading ? <>{[1, 2, 3, 4].map(index => <div className="card" key={index}><LoadingBlock rows={2} /></div>)}</> : <>
					<StatCard icon={Truck} label="Kendaraan Aktif" value={activeVehicles} detail={`${activeVehicles} armada sedang berjalan`} tone="blue" />
					<StatCard icon={Radio} label="Perangkat Online" value={`${online}/${devices.data?.length || 0}`} detail={devices.data?.length ? `${Math.round(online / devices.data.length * 100)}% perangkat terhubung` : 'Belum ada perangkat terdaftar'} tone="green" />
					<StatCard icon={Route} label="Perjalanan Aktif" value={active.length} detail={`${active.length} perjalanan sedang berlangsung`} tone="violet" />
					<StatCard icon={AlertTriangle} label="Alert Terbuka" value={openAlerts.length} detail={criticalAlerts.length ? `${criticalAlerts.length} alert kritis perlu tindakan` : 'Tidak ada alert kritis aktif'} tone="red" />
				</>}
			</div>
		</div>

		<div className="dashboard-middle grid grid-cols-1 gap-4 2xl:grid-cols-[minmax(0,1.55fr)_minmax(360px,.9fr)]">
			{devices.isError || trips.isError ? <section className="card"><ErrorState message="Peta tidak dapat dimuat karena data backend tidak tersedia." retry={() => { devices.refetch(); trips.refetch() }} /></section> : devices.isLoading || trips.isLoading ? <section className="card h-[410px]"><LoadingBlock rows={8} /></section> : <FleetMap devices={devices.data || []} telemetry={telemetry} trips={detailedTrips} alerts={alerts.data || []} />}
			<ActiveTrips trips={detailedTrips} loading={trips.isLoading} error={trips.isError} />
		</div>

		<div className="dashboard-insights grid grid-cols-1 gap-4 2xl:grid-cols-[minmax(0,1.55fr)_minmax(360px,.9fr)]">
			<TelemetryChart />
			<CriticalAlerts alerts={openAlerts} loading={alerts.isLoading} error={alerts.isError} />
		</div>

		<div className="dashboard-bottom grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.55fr)_minmax(320px,.9fr)]">
			<DeviceList devices={devices.data || []} trips={trips.data || []} loading={devices.isLoading} error={devices.isError} />
			<ActivityList events={events.data || []} loading={events.isLoading} error={events.isError} />
		</div>
	</div>
}
