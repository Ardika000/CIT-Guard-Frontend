import { useState, useEffect, type ReactNode } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Activity, BellRing, CheckCircle2, Cpu, Download, FileBarChart, History, MapPinned, Route, Settings as SettingsIcon, ShieldCheck, Users, Crosshair, MapPin, Navigation } from 'lucide-react'
import { alertService, auditService, deviceService, tripService } from '../api/services'
import { useAlerts, useAudit, useDevices, useEvents, useLatestTelemetry, useTrips } from '../hooks/useQueries'
import { mockOfficers, mockSettings } from '../mocks'
import type { AlertStatus, EventType, Severity, TripStatus } from '../types'
import { formatDateTime, relativeTime, roleLabel, titleize } from '../utils/format'
import { EmptyState, ErrorState, LoadingBlock } from '../components/States'
import { FilterBar, PageHeader, Pagination, SelectFilter } from '../components/PageParts'
import { DeviceFormModal } from '../components/devices/DeviceFormModal'
import { RouteEditorModal } from '../components/trips/RouteEditorModal'
import { Icon } from '../components/Icon'
import { MapContainer, Marker, Polyline, TileLayer, useMap, useMapEvents } from 'react-leaflet'
import L from 'leaflet'

const PER_PAGE=8
function usePage<T>(items:T[]){const [page,setPage]=useState(1);const pages=Math.max(1,Math.ceil(items.length/PER_PAGE));const safe=Math.min(page,pages);return {page:safe,setPage,pages,total:items.length,items:items.slice((safe-1)*PER_PAGE,safe*PER_PAGE)}}
const Status=({value}:{value:string})=><span className={`badge ${['online','active','completed','resolved'].includes(value)?'green':value==='offline'||value==='critical'||value==='cancelled'?'red':value==='warning'||value==='acknowledged'?'amber':'blue'}`}>{titleize(value)}</span>
function DataCard({loading,error,empty,children,retry}:{loading:boolean;error:boolean;empty:boolean;children:ReactNode;retry?:()=>void}){return <section className="card overflow-hidden">{loading?<LoadingBlock rows={7}/>:error?<ErrorState retry={retry}/>:<>{children}{empty&&<EmptyState title="Tidak ada hasil" message="Ubah pencarian atau filter untuk menampilkan data."/>}</>}</section>}

export function MonitoringPage(){const d=useDevices();const latest=useLatestTelemetry((d.data||[]).map(x=>x.device_id));const [q,setQ]=useState('');const rows=(d.data||[]).filter(x=>(x.device_id+x.name+(x.vehicle_plate||'')).toLowerCase().includes(q.toLowerCase()));const p=usePage(rows);return <><PageHeader title="Pemantauan Aktif" description="Posisi dan kondisi terakhir seluruh kendaraan CIT."/><DataCard loading={d.isLoading} error={d.isError} empty={!rows.length} retry={()=>d.refetch()}><FilterBar search={q} setSearch={setQ} placeholder="Cari kendaraan atau perangkat..."/><div className="table-wrap"><table className="data-table"><thead><tr><th>Kendaraan</th><th>Perangkat</th><th>Plat</th><th>Status</th><th>Kecepatan</th><th>Koordinat</th><th>Pintu</th><th>Pembaruan</th></tr></thead><tbody>{p.items.map(row=>{const t=latest[(d.data||[]).findIndex(x=>x.device_id===row.device_id)]?.data;return <tr key={row.device_id}><td className="font-semibold">{row.name}</td><td>{row.device_id}</td><td>{row.vehicle_plate||'—'}</td><td><Status value={row.status}/></td><td>{Math.round(t?.speed_kmh||0)} km/h</td><td>{t?`${t.lat.toFixed(5)}, ${t.lon.toFixed(5)}`:'—'}</td><td>{t?.doors?.some(Boolean)?<span className="text-red-600">Terbuka</span>:'Tertutup'}</td><td>{relativeTime(row.last_seen)}</td></tr>})}</tbody></table></div><Pagination {...p}/></DataCard></>}


export function DevicesPage() {
  const data = useDevices()
  const qc = useQueryClient()
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('')
  const [formOpen, setFormOpen] = useState(false)
  const mutation = useMutation({
    mutationFn: deviceService.create,
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['devices'] })
      setFormOpen(false)
    },
  })
  const rows = (data.data || []).filter((device) =>
    (!status || device.status === status) &&
    [device.device_id, device.name, device.device_type, device.vehicle_plate || '', device.manufacturer || '', device.model || '']
      .join(' ').toLowerCase().includes(q.toLowerCase())
  )
  const page = usePage(rows)
  const rawError = mutation.error instanceof Error ? mutation.error.message : ''
  const formError = rawError === 'device_already_exists'
    ? 'Device ID tersebut sudah terdaftar.'
    : rawError === 'invalid_device_id'
      ? 'Device ID hanya boleh berisi huruf, angka, garis bawah, atau strip.'
      : rawError === 'invalid_name'
        ? 'Nama perangkat wajib diisi dan maksimal 100 karakter.'
    : rawError === 'image_too_large'
      ? 'Ukuran foto melebihi batas 5 MB.'
      : rawError === 'invalid_image' || rawError === 'invalid_image_content'
        ? 'Format foto tidak valid. Pilih JPG, PNG, atau WebP.'
        : rawError

  return (
    <>
      <PageHeader
        title="Perangkat"
        description="Inventaris perangkat, kendaraan, dan status koneksi terakhir."
        action={<button onClick={() => { mutation.reset(); setFormOpen(true) }} className="inline-flex h-9 items-center gap-2 rounded-lg bg-blue-700 px-3.5 text-xs font-bold text-white hover:bg-blue-800"><Icon name="device" size={15}/>Tambah Perangkat</button>}
      />
      <DataCard loading={data.isLoading} error={data.isError} empty={!rows.length} retry={() => data.refetch()}>
        <FilterBar search={q} setSearch={setQ} placeholder="Cari ID, nama, tipe, atau kendaraan...">
          <SelectFilter value={status} onChange={setStatus}>
            <option value="">Semua Status</option>
            <option value="online">Online</option>
            <option value="offline">Offline</option>
          </SelectFilter>
        </FilterBar>
        <div className="table-wrap">
          <table className="data-table">
            <thead><tr><th>Perangkat</th><th>Nama dan Tipe</th><th>Kendaraan</th><th>Model</th><th>Status</th><th>Last Seen</th></tr></thead>
            <tbody>
              {page.items.map((device) => (
                <tr key={device.device_id}>
                  <td>
                    <div className="flex items-center gap-2.5">
                      {device.image_path ? <img src={new URL(device.image_path, import.meta.env.VITE_API_BASE_URL || 'http://localhost:3001/api').toString()} alt={device.name} className="size-10 rounded-lg border border-slate-200 object-cover"/> : <span className="grid size-10 place-items-center rounded-lg bg-slate-100 text-slate-500"><Icon name="device" size={18}/></span>}
                      <span className="font-semibold">{device.device_id}</span>
                    </div>
                  </td>
                  <td><span className="block font-semibold">{device.name}</span><span className="mt-0.5 block text-[10px] text-slate-500">{titleize(device.device_type)}</span></td>
                  <td>{device.vehicle_plate || '—'}</td>
                  <td>{[device.manufacturer, device.model].filter(Boolean).join(' · ') || '—'}</td>
                  <td><span className="flex items-center gap-2"><i className={`status-dot ${device.status === 'offline' ? 'offline' : ''}`}/>{titleize(device.status)}</span></td>
                  <td>{formatDateTime(device.last_seen)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pagination {...page}/>
      </DataCard>
      {formOpen && <DeviceFormModal error={formError} submitting={mutation.isPending} onClose={() => setFormOpen(false)} onSubmit={(payload) => mutation.mutate(payload)}/>}
    </>
  )
}

export function AlertsPage(){const [status,setStatus]=useState('');const [severity,setSeverity]=useState('');const [q,setQ]=useState('');const data=useAlerts(status as AlertStatus||undefined,severity as Severity||undefined);const qc=useQueryClient();const mutation=useMutation({mutationFn:({id,next}:{id:number;next:'acknowledged'|'resolved'})=>alertService.update(id,next),onSuccess:()=>qc.invalidateQueries({queryKey:['alerts']})});const rows=(data.data||[]).filter(x=>(x.device_id+x.type+x.message).toLowerCase().includes(q.toLowerCase()));const p=usePage(rows);return <><PageHeader title="Peringatan" description="Tinjau dan tindak lanjuti alert keamanan armada."/><DataCard loading={data.isLoading} error={data.isError} empty={!rows.length} retry={()=>data.refetch()}><FilterBar search={q} setSearch={setQ}><SelectFilter value={severity} onChange={setSeverity}><option value="">Semua Severity</option><option value="critical">Kritis</option><option value="warning">Peringatan</option><option value="info">Info</option></SelectFilter><SelectFilter value={status} onChange={setStatus}><option value="">Semua Status</option><option value="open">Terbuka</option><option value="acknowledged">Diakui</option><option value="resolved">Selesai</option></SelectFilter></FilterBar><div className="table-wrap"><table className="data-table"><thead><tr><th>ID</th><th>Waktu</th><th>Perangkat</th><th>Jenis</th><th>Pesan</th><th>Severity</th><th>Status</th><th>Aksi</th></tr></thead><tbody>{p.items.map(a=><tr key={a.id}><td>#{a.id}</td><td>{formatDateTime(a.created_at)}</td><td className="font-semibold">{a.device_id}</td><td>{titleize(a.type)}</td><td className="max-w-80">{a.message}</td><td><Status value={a.severity}/></td><td><Status value={a.status}/></td><td><div className="flex flex-wrap gap-1.5">{a.status==='open'&&<button disabled={mutation.isPending} className="table-action amber" onClick={()=>mutation.mutate({id:a.id,next:'acknowledged'})}>Akui</button>}{a.status!=='resolved'&&<button disabled={mutation.isPending} className="table-action green" onClick={()=>mutation.mutate({id:a.id,next:'resolved'})}>Selesaikan</button>}</div></td></tr>)}</tbody></table></div><Pagination {...p}/></DataCard></>}

export function EventsPage(){const [type,setType]=useState('');const [q,setQ]=useState('');const data=useEvents(type as EventType||undefined);const rows=(data.data||[]).filter(x=>(x.device_id+x.type+(x.trip_id||'')+(x.rfid_uid||'')).toLowerCase().includes(q.toLowerCase()));const p=usePage(rows);return <><PageHeader title="Event" description="Riwayat event RFID, pintu, panic, tamper, dan shock."/><DataCard loading={data.isLoading} error={data.isError} empty={!rows.length} retry={()=>data.refetch()}><FilterBar search={q} setSearch={setQ}><SelectFilter value={type} onChange={setType}><option value="">Semua Jenis</option>{['rfid','door_open','door_close','panic','tamper','shock'].map(x=><option key={x} value={x}>{titleize(x)}</option>)}</SelectFilter></FilterBar><div className="table-wrap"><table className="data-table"><thead><tr><th>ID</th><th>Waktu Perangkat</th><th>Perangkat</th><th>Trip</th><th>Jenis</th><th>Pintu</th><th>RFID UID</th><th>Buffered</th></tr></thead><tbody>{p.items.map(e=><tr key={e.id}><td>#{e.id}</td><td>{formatDateTime(e.device_ts)}</td><td className="font-semibold">{e.device_id}</td><td>{e.trip_id||'—'}</td><td><Status value={e.type}/></td><td>{e.door||'—'}</td><td>{e.rfid_uid||'—'}</td><td>{e.buffered?'Ya':'Tidak'}</td></tr>)}</tbody></table></div><Pagination {...p}/></DataCard></>}

export function OfficersPage(){const [q,setQ]=useState('');const rows=mockOfficers.filter(x=>(x.name+x.role+(x.rfid_uid||'')).toLowerCase().includes(q.toLowerCase()));const p=usePage(rows);return <><PageHeader title="Petugas" description="Data contoh terisolasi karena backend belum memiliki GET /api/officers."/><section className="card overflow-hidden"><FilterBar search={q} setSearch={setQ}/><div className="table-wrap"><table className="data-table"><thead><tr><th>ID</th><th>Nama</th><th>Peran</th><th>RFID UID</th><th>Status</th></tr></thead><tbody>{p.items.map(o=><tr key={o.officer_id}><td>#{o.officer_id}</td><td className="font-semibold">{o.name}</td><td>{roleLabel(o.role)}</td><td>{o.rfid_uid}</td><td><Status value={o.active?'active':'offline'}/></td></tr>)}</tbody></table></div><Pagination {...p}/></section></>}

export function ReportsPage(){const trips=useTrips();const [selected,setSelected]=useState('');const [q,setQ]=useState('');const report=useQuery({queryKey:['report',selected],queryFn:()=>tripService.report(selected),enabled:!!selected});const rows=(trips.data||[]).filter(t=>(t.trip_id+t.device_id+t.status).toLowerCase().includes(q.toLowerCase()));const p=usePage(rows);return <><PageHeader title="Laporan" description="Laporan audit perjalanan dihitung langsung oleh backend."/><div className="grid gap-4 xl:grid-cols-[1fr_420px]"><DataCard loading={trips.isLoading} error={trips.isError} empty={!rows.length}><FilterBar search={q} setSearch={setQ} placeholder="Cari trip atau perangkat..."/><div className="table-wrap"><table className="data-table"><thead><tr><th>Trip ID</th><th>Perangkat</th><th>Status</th><th>Mulai</th><th>Aksi</th></tr></thead><tbody>{p.items.map(t=><tr key={t.trip_id}><td className="font-semibold">{t.trip_id}</td><td>{t.device_id}</td><td><Status value={t.status}/></td><td>{formatDateTime(t.started_at)}</td><td><button onClick={()=>setSelected(t.trip_id)} className="table-action blue">Buka laporan</button></td></tr>)}</tbody></table></div><Pagination {...p}/></DataCard><section className="card overflow-hidden"><div className="card-head"><h3 className="card-title"><FileBarChart size={17}/>Detail Laporan</h3></div>{!selected?<EmptyState title="Pilih perjalanan" message="Pilih salah satu trip untuk melihat laporan audit."/>:report.isLoading?<LoadingBlock/>:report.isError?<ErrorState message="Laporan gagal dibuat."/>:report.data&&<div className="p-4"><div className="grid grid-cols-2 gap-3">{[['Jarak',`${(report.data.summary.distance_m/1000).toFixed(1)} km`],['Telemetri',report.data.summary.telemetry_count],['Stop',`${report.data.summary.stops_visited}/${report.data.summary.stops_planned}`],['Alert Kritis',report.data.summary.alerts_critical],['Data Buffered',report.data.summary.buffered_count],['Audit Chain',report.data.audit_chain.valid?'Valid':'Rusak']].map(([k,v])=><div key={k} className="rounded-xl bg-slate-50 p-3"><small className="text-slate-400">{k}</small><b className="mt-1 block text-lg text-slate-700">{v}</b></div>)}</div><button onClick={()=>{const blob=new Blob([JSON.stringify(report.data,null,2)],{type:'application/json'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=`${selected}-report.json`;a.click();URL.revokeObjectURL(a.href)}} className="soft-button mt-4 w-full"><Download size={15}/>Unduh JSON</button></div>}</section></div></>}

export function AuditPage(){const [entity,setEntity]=useState('');const data=useAudit(entity||undefined);const verify=useQuery({queryKey:['audit-verify'],queryFn:auditService.verify});const p=usePage(data.data||[]);return <><PageHeader title="Audit Log" description="Jejak audit immutable dengan verifikasi hash chain." action={<span className={`badge ${verify.data?.valid?'green':verify.isLoading?'gray':'red'}`}><ShieldCheck size={13}/>{verify.isLoading?'Memverifikasi…':verify.data?.valid?`Valid · ${verify.data.checked} baris`:'Verifikasi gagal'}</span>}/><DataCard loading={data.isLoading} error={data.isError} empty={!data.data?.length}><div className="border-b p-3"><SelectFilter value={entity} onChange={setEntity}><option value="">Semua Entitas</option><option value="event">Event</option><option value="alert">Alert</option><option value="trip">Trip</option><option value="device">Perangkat</option><option value="trip_stop">Trip Stop</option></SelectFilter></div><div className="table-wrap"><table className="data-table"><thead><tr><th>ID</th><th>Waktu</th><th>Entitas</th><th>Entity ID</th><th>Aksi</th><th>Hash</th></tr></thead><tbody>{p.items.map(a=><tr key={a.id}><td>#{a.id}</td><td>{formatDateTime(a.created_at)}</td><td>{a.entity}</td><td>{a.entity_id}</td><td><Status value={a.action}/></td><td className="font-mono text-[9px]">{a.hash.slice(0,18)}…</td></tr>)}</tbody></table></div><Pagination {...p}/></DataCard></>}

export function SettingsPage(){const [settings,setSettings]=useState(mockSettings);const [saved,setSaved]=useState(false);return <><PageHeader title="Pengaturan" description="Preferensi antarmuka disimpan lokal; backend belum memiliki endpoint pengaturan."/><section className="card max-w-2xl overflow-hidden"><div className="card-head"><h3 className="card-title"><SettingsIcon size={17}/>Preferensi Control Center</h3></div><div className="space-y-5 p-5"><label className="block text-xs font-semibold text-slate-600">Interval penyegaran data<select value={settings.refreshSeconds} onChange={e=>setSettings({...settings,refreshSeconds:Number(e.target.value)})} className="mt-2 block h-10 w-full rounded-lg border border-slate-200 px-3 font-normal"><option value={5}>5 detik</option><option value={15}>15 detik</option><option value={30}>30 detik</option></select></label><Toggle label="Bunyikan notifikasi alert kritis" value={settings.criticalSound} onChange={v=>setSettings({...settings,criticalSound:v})}/><Toggle label="Aktifkan notifikasi desktop" value={settings.desktopNotification} onChange={v=>setSettings({...settings,desktopNotification:v})}/><label className="block text-xs font-semibold text-slate-600">Zona waktu<input readOnly value="Asia/Jakarta (WIB)" className="mt-2 block h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 font-normal"/></label><button onClick={()=>{localStorage.setItem('citguard-settings',JSON.stringify(settings));setSaved(true);setTimeout(()=>setSaved(false),2000)}} className="rounded-lg bg-blue-600 px-4 py-2.5 text-xs font-bold text-white">{saved?'Tersimpan ✓':'Simpan Pengaturan'}</button></div></section></>}
function Toggle({label,value,onChange}:{label:string;value:boolean;onChange:(v:boolean)=>void}){return <label className="flex items-center justify-between text-xs font-semibold text-slate-600"><span>{label}</span><button type="button" onClick={()=>onChange(!value)} className={`relative h-6 w-11 rounded-full transition ${value?'bg-blue-600':'bg-slate-300'}`}><i className={`absolute top-1 size-4 rounded-full bg-white transition ${value?'left-6':'left-1'}`}/></button></label>}

export function NotFound(){return <div className="card grid min-h-[60vh] place-items-center text-center"><div><MapPinned size={42} className="mx-auto text-slate-300"/><h2 className="mt-3 text-xl font-bold">Halaman tidak ditemukan</h2><p className="mt-1 text-sm text-slate-400">Periksa kembali alamat halaman.</p></div></div>}

export const pageIcons={monitoring:MapPinned,trips:Route,devices:Cpu,alerts:BellRing,events:Activity,officers:Users,reports:FileBarChart,audit:History,settings:SettingsIcon,ok:CheckCircle2}

type PlacePoint = { name: string; lat: number; lon: number }

const pinOriginIcon = L.divIcon({
  className: '',
  iconSize: [24, 24],
  iconAnchor: [12, 12],
  html: '<div style="width:18px;height:18px;border-radius:9999px;background:#16a34a;border:3px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.35)"></div>',
})

const pinDestIcon = L.divIcon({
  className: '',
  iconSize: [24, 24],
  iconAnchor: [12, 12],
  html: '<div style="width:18px;height:18px;border-radius:9999px;background:#e11d48;border:3px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.35)"></div>',
})

function MapInteraction({
  pickMode,
  focusCoord,
  onPick,
}: {
  pickMode: 'origin' | 'destination'
  focusCoord: [number, number] | null
  onPick: (lat: number, lon: number) => void
}) {
  const map = useMap()
  useEffect(() => {
    if (focusCoord) map.flyTo(focusCoord, 15, { duration: 0.6 })
  }, [focusCoord, map])

  useMapEvents({
    click(e) {
      onPick(e.latlng.lat, e.latlng.lng)
    },
  })
  return null
}

function PlaceAutocompleteInput({
  label,
  placeholder,
  value,
  onSelect,
  extraButton,
}: {
  label: string
  placeholder: string
  value: PlacePoint | null
  onSelect: (place: PlacePoint | null) => void
  extraButton?: ReactNode
}) {
  const [text, setText] = useState(value?.name || '')
  const [suggestions, setSuggestions] = useState<PlacePoint[]>([])
  const [searching, setSearching] = useState(false)
  const [showDropdown, setShowDropdown] = useState(false)

  useEffect(() => {
    setText(value?.name || '')
  }, [value])

  useEffect(() => {
    const q = text.trim()
    if (q.length < 3 || value?.name === q) {
      setSuggestions([])
      return
    }
    const timer = setTimeout(async () => {
      setSearching(true)
      try {
        // Photon API (OpenStreetMap) dengan bias koordinat wilayah Jabodetabek/Indonesia
        const res = await fetch(
          `https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&lat=-6.35&lon=106.84&limit=5`
        )
        const data = await res.json()
        const items: PlacePoint[] = (data.features || []).map((f: any) => {
          const p = f.properties || {}
          const labelParts = [p.name, p.street, p.district || p.city, p.state].filter(Boolean)
          return {
            name: labelParts.join(', ') || q,
            lat: f.geometry.coordinates[1],
            lon: f.geometry.coordinates[0],
          }
        })
        setSuggestions(items)
        setShowDropdown(true)
      } catch {
        setSuggestions([])
      } finally {
        setSearching(false)
      }
    }, 350)
    return () => clearTimeout(timer)
  }, [text, value])

  return (
    <div className="relative">
      <div className="flex items-center justify-between">
        <label className="font-semibold text-slate-700">{label}</label>
        {extraButton}
      </div>
      <input
        type="text"
        required
        placeholder={placeholder}
        value={text}
        onFocus={() => suggestions.length > 0 && setShowDropdown(true)}
        onChange={(e) => {
          setText(e.target.value)
          if (value) onSelect(null)
        }}
        className="mt-1 block h-9 w-full rounded-lg border border-slate-200 px-3 text-xs font-normal focus:border-blue-500 focus:outline-none"
      />
      {searching && (
        <span className="absolute right-3 top-[31px] text-[10px] text-slate-400">Mencari...</span>
      )}
      {value && (
        <p className="mt-0.5 text-[10px] text-emerald-600">
          ✓ Titik terkunci ({value.lat.toFixed(5)}, {value.lon.toFixed(5)})
        </p>
      )}
      {showDropdown && suggestions.length > 0 && (
        <ul className="absolute z-[1000] mt-1 max-h-44 w-full overflow-y-auto rounded-xl border border-slate-200 bg-white py-1 shadow-xl">
          {suggestions.map((item, idx) => (
            <li key={idx}>
              <button
                type="button"
                onClick={() => {
                  onSelect(item)
                  setText(item.name)
                  setShowDropdown(false)
                }}
                className="flex w-full items-start gap-2 px-3 py-2 text-left text-[11px] text-slate-700 hover:bg-blue-50"
              >
                <MapPin size={13} className="mt-0.5 shrink-0 text-blue-600" />
                <span className="line-clamp-2">{item.name}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
// export function TripsPage(){const [status,setStatus]=useState('');const [q,setQ]=useState('');const data=useTrips(status as TripStatus||undefined);const rows=(data.data||[]).filter(x=>(x.trip_id+x.device_id).toLowerCase().includes(q.toLowerCase()));const p=usePage(rows);return <><PageHeader title="Perjalanan" description="Kelola rencana dan status perjalanan armada."/><DataCard loading={data.isLoading} error={data.isError} empty={!rows.length} retry={()=>data.refetch()}><FilterBar search={q} setSearch={setQ} placeholder="Cari Trip ID atau kendaraan..."><SelectFilter value={status} onChange={setStatus}><option value="">Semua Status</option><option value="planned">Direncanakan</option><option value="active">Aktif</option><option value="completed">Selesai</option><option value="cancelled">Dibatalkan</option></SelectFilter></FilterBar><div className="table-wrap"><table className="data-table"><thead><tr><th>Trip ID</th><th>Perangkat</th><th>Status</th><th>Rencana Mulai</th><th>Mulai</th><th>Selesai</th><th>Toleransi Rute</th></tr></thead><tbody>{p.items.map(t=><tr key={t.trip_id}><td className="font-semibold text-blue-700">{t.trip_id}</td><td>{t.device_id}</td><td><Status value={t.status}/></td><td>{formatDateTime(t.planned_start)}</td><td>{formatDateTime(t.started_at)}</td><td>{formatDateTime(t.ended_at)}</td><td>{t.route_tolerance_m} m</td></tr>)}</tbody></table></div><Pagination {...p}/></DataCard></>}
export function TripsPage() {
  const [status, setStatus] = useState('')
  const [q, setQ] = useState('')
  const [openModal, setOpenModal] = useState(false)
  const [deviceId, setDeviceId] = useState('')
  const [origin, setOrigin] = useState<PlacePoint | null>(null)
  const [destination, setDestination] = useState<PlacePoint | null>(null)
  const [pickMode, setPickMode] = useState<'origin' | 'destination'>('origin')
  const [focusCoord, setFocusCoord] = useState<[number, number] | null>(null)
  const [tolerance, setTolerance] = useState(100)
  const [submitting, setSubmitting] = useState(false)
  const [locating, setLocating] = useState(false)
  const [formError, setFormError] = useState('')
  const [routeTripId, setRouteTripId] = useState('')
  const [finishTripId, setFinishTripId] = useState('')

  const qc = useQueryClient()
  const devices = useDevices()
  const data = useTrips((status as TripStatus) || undefined)
  const routeDetail = useQuery({
    queryKey: ['trip', routeTripId],
    queryFn: () => tripService.detail(routeTripId),
    enabled: Boolean(routeTripId),
  })
  const routeMutation = useMutation({
    mutationFn: ({ tripId, points }: { tripId: string; points: Array<{ lat: number; lon: number }> }) => tripService.updateRoute(tripId, points),
    onSuccess: async (_result, variables) => {
      await qc.invalidateQueries({ queryKey: ['trips'] })
      await qc.invalidateQueries({ queryKey: ['trip', variables.tripId] })
      setRouteTripId('')
    },
  })
  const finishMutation = useMutation({
    mutationFn: (tripId: string) => tripService.updateStatus(tripId, 'completed'),
    onSuccess: async (_result, tripId) => {
      await qc.invalidateQueries({ queryKey: ['trips'] })
      await qc.invalidateQueries({ queryKey: ['trip', tripId] })
      setFinishTripId('')
    },
  })
  const routeErrorCode = routeMutation.error instanceof Error ? routeMutation.error.message : ''
  const routeError = routeErrorCode === 'invalid_route_points'
    ? 'Rute harus memiliki 2 sampai 100 titik koordinat yang valid.'
    : routeErrorCode === 'trip_route_not_editable'
      ? 'Rute hanya dapat diedit saat perjalanan direncanakan atau aktif.'
      : routeErrorCode
  const rows = (data.data || []).filter((x) => (x.trip_id + x.device_id).toLowerCase().includes(q.toLowerCase()))
  const p = usePage(rows)

  // Ambil lokasi GPS user saat ini (dari browser/HP) dan ubah jadi nama alamat (Reverse Geocoding)
  function handleUseMyLocation() {
    if (!navigator.geolocation) {
      return setFormError('Browser tidak mendukung akses lokasi GPS.')
    }
    setLocating(true)
    setFormError('')
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude
        const lon = pos.coords.longitude
        let placeName = `Lokasi Saya (${lat.toFixed(5)}, ${lon.toFixed(5)})`
        try {
          const res = await fetch(`https://photon.komoot.io/reverse?lat=${lat}&lon=${lon}`)
          const geo = await res.json()
          const props = geo.features?.[0]?.properties
          if (props) {
            placeName = [props.name, props.street, props.district || props.city].filter(Boolean).join(', ') || placeName
          }
        } catch {}
        setOrigin({ name: placeName, lat, lon })
        setFocusCoord([lat, lon])
        setPickMode('destination')
        setLocating(false)
      },
      () => {
        setLocating(false)
        setFormError('Izin lokasi ditolak browser. Aktifkan izin lokasi atau pilih lewat pencarian/peta.')
      },
      { enableHighAccuracy: true, timeout: 8000 }
    )
  }

  // Saat operator klik langsung di peta mini
  async function handleMapClick(lat: number, lon: number) {
    let placeName = `Titik Peta (${lat.toFixed(5)}, ${lon.toFixed(5)})`
    try {
      const res = await fetch(`https://photon.komoot.io/reverse?lat=${lat}&lon=${lon}`)
      const geo = await res.json()
      const props = geo.features?.[0]?.properties
      if (props) {
        placeName = [props.name, props.street, props.district || props.city].filter(Boolean).join(', ') || placeName
      }
    } catch {}

    if (pickMode === 'origin') {
      setOrigin({ name: placeName, lat, lon })
      setPickMode('destination')
    } else {
      setDestination({ name: placeName, lat, lon })
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setFormError('')
    const targetDevice = deviceId || devices.data?.[0]?.device_id || ''
    if (!targetDevice) return setFormError('Pilih kendaraan / Device ID terlebih dahulu.')
    if (!origin) return setFormError('Pilih Lokasi Asal dari rekomendasi atau klik di peta.')
    if (!destination) return setFormError('Pilih Lokasi Tujuan dari rekomendasi atau klik di peta.')

    setSubmitting(true)
    try {
      await tripService.create({
        device_id: targetDevice,
        origin,
        destination,
        route_tolerance_m: tolerance,
        activate_now: true,
      })
      await qc.invalidateQueries({ queryKey: ['trips'] })
      setOpenModal(false)
      setOrigin(null)
      setDestination(null)
    } catch (err: any) {
      setFormError(err?.message || 'Gagal membuat perjalanan. Pastikan perangkat tidak memiliki trip aktif lain.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <>
      <PageHeader
        title="Perjalanan"
        description="Kelola rencana dan status perjalanan armada."
        action={
          <button
            onClick={() => {
              setDeviceId(devices.data?.[0]?.device_id || '')
              setOrigin(null)
              setDestination(null)
              setPickMode('origin')
              setFormError('')
              setOpenModal(true)
            }}
            className="rounded-lg bg-[#1767c8] px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:bg-[#1355a6]"
          >
            + Perjalanan Baru
          </button>
        }
      />

      <DataCard
        loading={data.isLoading}
        error={data.isError}
        empty={!rows.length}
        retry={() => data.refetch()}
      >
        <FilterBar search={q} setSearch={setQ} placeholder="Cari Trip ID atau kendaraan...">
          <SelectFilter value={status} onChange={setStatus}>
            <option value="">Semua Status</option>
            <option value="planned">Direncanakan</option>
            <option value="active">Aktif</option>
            <option value="completed">Selesai</option>
            <option value="cancelled">Dibatalkan</option>
          </SelectFilter>
        </FilterBar>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Trip ID</th>
                <th>Perangkat</th>
                <th>Status</th>
                <th>Rencana Mulai</th>
                <th>Mulai</th>
                <th>Selesai</th>
                <th>Toleransi Rute</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {p.items.map((t) => (
                <tr key={t.trip_id}>
                  <td className="font-semibold text-blue-700">{t.trip_id}</td>
                  <td>{t.device_id}</td>
                  <td>
                    <Status value={t.status} />
                  </td>
                  <td>{formatDateTime(t.planned_start)}</td>
                  <td>{formatDateTime(t.started_at)}</td>
                  <td>{formatDateTime(t.ended_at)}</td>
                  <td>{t.route_tolerance_m} m</td>
                  <td>
                    <div className="flex flex-wrap gap-1.5">
                      {(t.status === 'planned' || t.status === 'active') && <button type="button" onClick={() => { routeMutation.reset(); setRouteTripId(t.trip_id) }} className="table-action blue"><Icon name="route" size={13}/>Edit Rute</button>}
                      {t.status === 'active' && <button type="button" onClick={() => { finishMutation.reset(); setFinishTripId(t.trip_id) }} className="table-action green">Selesaikan</button>}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pagination {...p} />
      </DataCard>

      {openModal && (
        <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-slate-950/45 p-4 backdrop-blur-[1px]">
          <div className="w-full max-w-2xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
              <div>
                <h3 className="text-sm font-bold text-slate-800">Buat Perjalanan Armada Baru</h3>
                <p className="text-[11px] text-slate-400">
                  Ketik nama tempat untuk memilih rekomendasi, gunakan lokasi saat ini, atau klik langsung di peta
                </p>
              </div>
              <button onClick={() => setOpenModal(false)} className="text-slate-400 hover:text-slate-600">
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmit} className="grid gap-4 p-5 text-xs md:grid-cols-2">
              <div className="space-y-3">
                {formError && (
                  <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[11px] text-red-600">
                    {formError}
                  </div>
                )}

                <label className="block font-semibold text-slate-700">
                  Kendaraan / ID Perangkat IoT
                  <select
                    value={deviceId}
                    onChange={(e) => setDeviceId(e.target.value)}
                    className="mt-1 block h-9 w-full rounded-lg border border-slate-200 bg-white px-3 font-normal"
                    required
                  >
                    {(devices.data || []).map((d) => (
                      <option key={d.device_id} value={d.device_id}>
                        {d.device_id} — {d.name} ({d.status})
                      </option>
                    ))}
                  </select>
                </label>

                <PlaceAutocompleteInput
                  label="Lokasi Asal (Titik Awal)"
                  placeholder="Ketik nama tempat (min. 3 huruf)..."
                  value={origin}
                  onSelect={(val) => {
                    setOrigin(val)
                    if (val) {
                      setFocusCoord([val.lat, val.lon])
                      setPickMode('destination')
                    }
                  }}
                  extraButton={
                    <button
                      type="button"
                      onClick={handleUseMyLocation}
                      disabled={locating}
                      className="flex items-center gap-1 rounded bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 hover:bg-emerald-100"
                    >
                      <Crosshair size={11} />
                      {locating ? 'Mendeteksi...' : 'Lokasi Saya Saat Ini'}
                    </button>
                  }
                />

                <PlaceAutocompleteInput
                  label="Lokasi Tujuan (Target)"
                  placeholder="Ketik tujuan (misal: AEON Sentul)..."
                  value={destination}
                  onSelect={(val) => {
                    setDestination(val)
                    if (val) setFocusCoord([val.lat, val.lon])
                  }}
                />

                <label className="block font-semibold text-slate-700">
                  Toleransi Deviasi Rute (meter)
                  <input
                    type="number"
                    min={20}
                    max={2000}
                    value={tolerance}
                    onChange={(e) => setTolerance(Number(e.target.value))}
                    className="mt-1 block h-9 w-full rounded-lg border border-slate-200 px-3 font-normal"
                  />
                </label>
              </div>

              {/* Sisi Kanan: Peta Interaktif Mini untuk Pilih Pin Langsung */}
              <div className="flex flex-col">
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="font-semibold text-slate-700">Pilih via Peta</span>
                  <div className="flex gap-1 text-[10px]">
                    <button
                      type="button"
                      onClick={() => setPickMode('origin')}
                      className={`rounded px-2 py-0.5 font-semibold ${
                        pickMode === 'origin' ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      Set Asal
                    </button>
                    <button
                      type="button"
                      onClick={() => setPickMode('destination')}
                      className={`rounded px-2 py-0.5 font-semibold ${
                        pickMode === 'destination' ? 'bg-rose-600 text-white' : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      Set Tujuan
                    </button>
                  </div>
                </div>

                <div className="relative h-[230px] overflow-hidden rounded-xl border border-slate-200">
                  <MapContainer center={[-6.35, 106.84]} zoom={11} className="h-full w-full">
                    <TileLayer
                      attribution="&copy; OpenStreetMap"
                      url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                    />
                    <MapInteraction pickMode={pickMode} focusCoord={focusCoord} onPick={handleMapClick} />
                    {origin && <Marker position={[origin.lat, origin.lon]} icon={pinOriginIcon} />}
                    {destination && <Marker position={[destination.lat, destination.lon]} icon={pinDestIcon} />}
                    {origin && destination && (
                      <Polyline
                        positions={[
                          [origin.lat, origin.lon],
                          [destination.lat, destination.lon],
                        ]}
                        pathOptions={{ color: '#1767c8', dashArray: '6 6', weight: 3 }}
                      />
                    )}
                  </MapContainer>
                  <div className="pointer-events-none absolute bottom-2 left-2 z-[500] rounded bg-white/90 px-2 py-1 text-[10px] text-slate-600 shadow">
                    <Navigation size={10} className="mr-1 inline text-blue-600" />
                    Klik peta untuk menaruh pin <b>{pickMode === 'origin' ? 'Asal (Hijau)' : 'Tujuan (Merah)'}</b>
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-100 pt-3 md:col-span-2">
                <button
                  type="button"
                  onClick={() => setOpenModal(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-lg bg-[#1767c8] px-4 py-2 font-bold text-white hover:bg-[#1355a6] disabled:opacity-50"
                >
                  {submitting ? 'Membuat Rute...' : 'Mulai Perjalanan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {routeTripId && routeDetail.isLoading && <div className="fixed inset-0 z-100 grid place-items-center bg-slate-950/35 p-4"><div className="rounded-lg bg-white px-5 py-4 text-sm text-slate-600 shadow-xl">Memuat rute perjalanan...</div></div>}
      {routeTripId && routeDetail.isError && <div className="fixed inset-0 z-100 grid place-items-center bg-slate-950/35 p-4"><div role="alert" className="rounded-lg bg-white p-5 shadow-xl"><p className="text-sm text-red-700">Rute perjalanan gagal dimuat.</p><button onClick={() => setRouteTripId('')} className="mt-3 text-xs font-semibold text-blue-700">Tutup</button></div></div>}
      {routeTripId && routeDetail.data && <RouteEditorModal trip={routeDetail.data} routePoints={routeDetail.data.route_points || []} error={routeError} saving={routeMutation.isPending} onClose={() => setRouteTripId('')} onSave={(points) => routeMutation.mutate({ tripId: routeTripId, points })}/>}
      {finishTripId && <div className="fixed inset-0 z-100 grid place-items-center bg-slate-950/45 p-4 backdrop-blur-[1px]">
        <section role="dialog" aria-modal="true" aria-labelledby="finish-trip-title" className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 shadow-2xl">
          <h2 id="finish-trip-title" className="text-base font-bold text-slate-800">Selesaikan perjalanan?</h2>
          <p className="mt-2 text-sm text-slate-600">Trip <b>{finishTripId}</b> akan ditandai selesai. Stop yang masih terbuka akan ditutup dan diperiksa sistem.</p>
          {finishMutation.error instanceof Error && <p role="alert" className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">{finishMutation.error.message === 'invalid_transition' ? 'Status perjalanan sudah berubah. Muat ulang data lalu coba lagi.' : finishMutation.error.message}</p>}
          <div className="mt-5 flex justify-end gap-2">
            <button type="button" disabled={finishMutation.isPending} onClick={() => setFinishTripId('')} className="soft-button">Batal</button>
            <button type="button" disabled={finishMutation.isPending} onClick={() => finishMutation.mutate(finishTripId)} className="h-9 rounded-lg bg-emerald-700 px-4 text-xs font-bold text-white hover:bg-emerald-800 disabled:opacity-50">{finishMutation.isPending ? 'Menyelesaikan...' : 'Ya, Selesaikan'}</button>
          </div>
        </section>
      </div>}
    </>
  )
}