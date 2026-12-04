import { CircleMarker, MapContainer, Polyline, TileLayer, Tooltip, useMap, useMapEvents } from 'react-leaflet'
import { useEffect, useRef, useState } from 'react'
import type { RoutePoint, TripStatus } from '../../types'
import { Icon } from '../Icon'

type EditableTrip = { trip_id: string; device_id: string; status: TripStatus }
type RouteCoordinate = Pick<RoutePoint, 'lat' | 'lon'> & { place_name: string }
type PlaceSuggestion = RouteCoordinate

function formatRouteText(points: Array<Pick<RoutePoint, 'lat' | 'lon'>>) {
  return points.map((point) => `${point.lat.toFixed(6)}, ${point.lon.toFixed(6)}`).join('\n')
}

function parseRouteText(text: string): { points: Array<Pick<RoutePoint, 'lat' | 'lon'>>; error: string } {
  const lines = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean)
  if (lines.length > 100) return { points: [], error: 'Rute maksimal 100 titik.' }

  const points: Array<Pick<RoutePoint, 'lat' | 'lon'>> = []
  for (let index = 0; index < lines.length; index++) {
    const values = lines[index].split(/[,\s]+/).filter(Boolean)
    if (values.length !== 2) {
      return { points: [], error: `Baris ${index + 1} harus berisi latitude, longitude.` }
    }
    const lat = Number(values[0])
    const lon = Number(values[1])
    if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lon) || lon < -180 || lon > 180) {
      return { points: [], error: `Koordinat pada baris ${index + 1} di luar rentang yang valid.` }
    }
    points.push({ lat, lon })
  }
  return { points, error: '' }
}

export function RouteEditorModal({
  trip,
  routePoints,
  error,
  saving,
  onClose,
  onSave,
}: {
  trip: EditableTrip
  routePoints: RoutePoint[]
  error: string
  saving: boolean
  onClose: () => void
  onSave: (points: Array<Pick<RoutePoint, 'lat' | 'lon'> & { place_name: string | null }>) => void
}) {
  const initialPoints: RouteCoordinate[] = routePoints.map(({ lat, lon, place_name }) => ({ lat, lon, place_name: place_name || '' }))
  const [points, setPoints] = useState<RouteCoordinate[]>(initialPoints)
  const [routeText, setRouteText] = useState(() => formatRouteText(initialPoints))
  const [drawingNew, setDrawingNew] = useState(initialPoints.length < 2)
  const [placeQuery, setPlaceQuery] = useState('')
  const [suggestions, setSuggestions] = useState<PlaceSuggestion[]>([])
  const [searchingPlaces, setSearchingPlaces] = useState(false)
  const parsedText = parseRouteText(routeText)
  const canSave = !parsedText.error && points.length >= 2
  const mapCenter: [number, number] = points.length
    ? [points[0].lat, points[0].lon]
    : [-6.2, 106.82]

  useEffect(() => {
    const query = placeQuery.trim()
    if (query.length < 3) {
      setSuggestions([])
      return
    }
    const timer = setTimeout(async () => {
      setSearchingPlaces(true)
      try {
        const response = await fetch(`https://photon.komoot.io/api/?q=${encodeURIComponent(query)}&lat=-6.35&lon=106.84&limit=5`)
        if (!response.ok) throw new Error('place_search_failed')
        const result = await response.json()
        setSuggestions((result.features || []).map((feature: { properties?: Record<string, string>; geometry?: { coordinates?: [number, number] } }) => {
          const properties = feature.properties || {}
          const name = [properties.name, properties.street, properties.district || properties.city, properties.state].filter(Boolean).join(', ')
          return { place_name: name || query, lat: feature.geometry?.coordinates?.[1] ?? NaN, lon: feature.geometry?.coordinates?.[0] ?? NaN }
        }).filter((place: PlaceSuggestion) => Number.isFinite(place.lat) && Number.isFinite(place.lon)))
      } catch {
        setSuggestions([])
      } finally {
        setSearchingPlaces(false)
      }
    }, 350)
    return () => clearTimeout(timer)
  }, [placeQuery])

  function addPoint(lat: number, lon: number) {
    if (points.length >= 100) return
    const point = { lat, lon, place_name: '' }
    const next = !drawingNew && points.length >= 2
      ? [...points.slice(0, -1), point, points[points.length - 1]]
      : [...points, point]
    setPoints(next)
    setRouteText(formatRouteText(next))
  }

  function addNamedPlace(place: PlaceSuggestion) {
    if (points.length >= 100) return
    const nextPoint = { ...place }
    const next = !drawingNew && points.length >= 2
      ? [...points.slice(0, -1), nextPoint, points[points.length - 1]]
      : [...points, nextPoint]
    setPoints(next)
    setRouteText(formatRouteText(next))
    setPlaceQuery('')
    setSuggestions([])
  }

  function updatePlaceName(index: number, placeName: string) {
    setPoints((current) => current.map((point, pointIndex) => pointIndex === index ? { ...point, place_name: placeName } : point))
  }

  function removePoint(index: number) {
    const next = points.filter((_point, pointIndex) => pointIndex !== index)
    setPoints(next)
    setRouteText(formatRouteText(next))
    setDrawingNew(true)
  }

  function undoPoint() {
    if (!drawingNew && points.length <= 2) return
    const next = drawingNew ? points.slice(0, -1) : [...points.slice(0, -2), points[points.length - 1]]
    setPoints(next)
    setRouteText(formatRouteText(next))
  }

  function startOver() {
    setPoints([])
    setRouteText('')
    setDrawingNew(true)
  }

  function restoreRoute() {
    const next: RouteCoordinate[] = routePoints.map(({ lat, lon, place_name }) => ({ lat, lon, place_name: place_name || '' }))
    setPoints(next)
    setRouteText(formatRouteText(next))
    setDrawingNew(next.length < 2)
  }

  function changeRouteText(value: string) {
    setRouteText(value)
    const parsed = parseRouteText(value)
    if (!parsed.error) {
      setPoints(parsed.points.map((point, index) => ({ ...point, place_name: points[index]?.place_name || '' })))
      setDrawingNew(true)
    }
  }

  return (
    <div className="fixed inset-0 z-100 grid place-items-center overflow-y-auto bg-slate-950/45 p-4 backdrop-blur-[1px]">
      <section role="dialog" aria-modal="true" aria-labelledby="route-editor-title" className="my-auto flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl">
        <header className="flex items-start justify-between border-b border-slate-100 px-5 py-4">
          <div>
            <h2 id="route-editor-title" className="flex items-center gap-2 text-base font-bold text-slate-800"><Icon name="route" size={18}/>Edit Rute {trip.trip_id}</h2>
            <p className="mt-1 text-xs text-slate-500">{trip.device_id} · {trip.status === 'active' ? 'Perjalanan aktif' : 'Perjalanan direncanakan'} · {points.length} titik</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Tutup" className="grid size-8 place-items-center rounded-lg text-slate-500 hover:bg-slate-100"><Icon name="close" size={18}/></button>
        </header>

        <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 px-5 py-3">
          <button type="button" onClick={undoPoint} disabled={points.length === 0 || (!drawingNew && points.length <= 2)} className="soft-button disabled:opacity-40">Batalkan titik terakhir</button>
          <button type="button" onClick={startOver} className="soft-button">Gambar ulang</button>
          <button type="button" onClick={restoreRoute} disabled={!routePoints.length} className="soft-button disabled:opacity-40">Pulihkan rute awal</button>
          <span className="ml-auto text-[11px] text-slate-500">Klik peta atau edit koordinat di kolom teks.</span>
        </div>

        {error && <p role="alert" className="mx-5 mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">{error}</p>}
        {parsedText.error && <p role="alert" className="mx-5 mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">{parsedText.error}</p>}

        <div className="grid min-h-90 flex-1 gap-3 overflow-y-auto p-4 lg:grid-cols-[minmax(0,1.15fr)_minmax(280px,.85fr)]">
          <div className="h-80 overflow-hidden rounded-lg border border-slate-200 lg:h-auto lg:min-h-90">
              <MapContainer center={mapCenter} zoom={points.length ? 13 : 11} zoomAnimation={false} className="h-full min-h-80 w-full">
              <TileLayer attribution="&copy; OpenStreetMap" url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"/>
              <FitRouteBounds points={points}/>
              <RouteMapClick onAdd={addPoint}/>
              {points.length > 1 && <Polyline positions={points.map((point) => [point.lat, point.lon] as [number, number])} pathOptions={{ color: '#1767c8', weight: 5 }}/>} 
              {points.map((point, index) => (
                <CircleMarker key={`${index}-${point.lat}-${point.lon}`} center={[point.lat, point.lon]} radius={7} pathOptions={{ color: '#fff', weight: 2, fillColor: index === 0 ? '#059669' : index === points.length - 1 ? '#e11d48' : '#1767c8', fillOpacity: 1 }}>
                  <Tooltip permanent direction="top">{point.place_name || (index === 0 ? 'Asal' : index === points.length - 1 ? 'Tujuan' : `Titik ${index + 1}`)}</Tooltip>
                </CircleMarker>
              ))}
            </MapContainer>
          </div>
          <div className="flex min-h-80 flex-col gap-2">
            <label htmlFor="route-place-search" className="text-xs font-semibold text-slate-700">Cari tempat untuk waypoint</label>
            <div className="relative">
              <input id="route-place-search" value={placeQuery} onChange={(event) => setPlaceQuery(event.target.value)} placeholder="Ketik nama lokasi atau alamat..." className="h-9 w-full rounded-lg border border-slate-200 px-3 text-xs outline-none focus:border-blue-500"/>
              {searchingPlaces && <span className="absolute right-3 top-2 text-[10px] text-slate-400">Mencari...</span>}
              {suggestions.length > 0 && <ul className="absolute z-100 mt-1 max-h-36 w-full overflow-y-auto rounded-lg border border-slate-200 bg-white py-1 shadow-lg">{suggestions.map((place, index) => <li key={`${place.lat}-${place.lon}-${index}`}><button type="button" onClick={() => addNamedPlace(place)} className="w-full px-3 py-2 text-left text-xs text-slate-700 hover:bg-blue-50"><span className="block truncate font-semibold">{place.place_name}</span><span className="text-[10px] text-slate-400">{place.lat.toFixed(5)}, {place.lon.toFixed(5)}</span></button></li>)}</ul>}
            </div>
            <p className="text-[10px] text-slate-500">Pilih hasil untuk menambahkan titik ke rute. Nama juga dapat diedit pada daftar waypoint.</p>
            <div className="max-h-40 space-y-1 overflow-y-auto rounded-lg border border-slate-200 p-2">
              {points.map((point, index) => <div key={`${index}-${point.lat}-${point.lon}`} className="grid grid-cols-[22px_minmax(0,1fr)_auto] items-center gap-2">
                <span className="text-center text-[10px] font-bold text-slate-400">{index + 1}</span>
                <div className="min-w-0"><input aria-label={`Nama waypoint ${index + 1}`} value={point.place_name} onChange={(event) => updatePlaceName(index, event.target.value)} placeholder={index === 0 ? 'Nama titik asal' : index === points.length - 1 ? 'Nama tujuan' : `Nama titik ${index + 1}`} maxLength={160} className="h-8 w-full rounded-md border border-slate-200 px-2 text-[11px] outline-none focus:border-blue-500"/><span className="mt-0.5 block truncate font-mono text-[9px] text-slate-400">{point.lat.toFixed(5)}, {point.lon.toFixed(5)}</span></div>
                <button type="button" onClick={() => removePoint(index)} aria-label={`Hapus waypoint ${index + 1}`} className="grid size-7 place-items-center rounded-md text-slate-400 hover:bg-red-50 hover:text-red-600"><Icon name="close" size={14}/></button>
              </div>)}
              {points.length === 0 && <p className="p-2 text-center text-[11px] text-slate-400">Belum ada waypoint. Cari tempat atau klik peta.</p>}
            </div>
            <label htmlFor="route-coordinate-text" className="mt-1 text-xs font-semibold text-slate-700">Koordinat rute <span className="font-normal text-slate-500">({points.length} titik)</span></label>
            <textarea id="route-coordinate-text" value={routeText} onChange={(event) => changeRouteText(event.target.value)} spellCheck={false} aria-describedby="route-coordinate-help" placeholder={'-6.208800, 106.845600\n-6.202000, 106.834000\n-6.195000, 106.823000'} className="min-h-65 flex-1 resize-y rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-xs leading-6 text-slate-700 outline-none focus:border-blue-500"/>
            <p id="route-coordinate-help" className="text-[11px] text-slate-500">Satu titik per baris dengan format latitude, longitude.</p>
          </div>
        </div>

        <footer className="flex items-center justify-between gap-3 border-t border-slate-100 px-5 py-4">
          <p className="text-[11px] text-slate-500">Minimal 2 titik, maksimal 100. Rute ini dipakai untuk tampilan peta dan deteksi deviasi.</p>
          <div className="flex shrink-0 gap-2">
            <button type="button" onClick={onClose} className="soft-button">Batal</button>
            <button type="button" onClick={() => onSave(points.map((point) => ({ ...point, place_name: point.place_name.trim() || null })))} disabled={saving || !canSave} className="h-9 rounded-lg bg-blue-700 px-4 text-xs font-bold text-white hover:bg-blue-800 disabled:opacity-50">{saving ? 'Menyimpan...' : 'Simpan Rute'}</button>
          </div>
        </footer>
      </section>
    </div>
  )
}

function RouteMapClick({ onAdd }: { onAdd: (lat: number, lon: number) => void }) {
  useMapEvents({ click: (event) => onAdd(event.latlng.lat, event.latlng.lng) })
  return null
}

function FitRouteBounds({ points }: { points: Array<Pick<RoutePoint, 'lat' | 'lon'>> }) {
  const map = useMap()
  const hasFit = useRef(false)
  useEffect(() => {
    if (points.length > 1 && !hasFit.current) {
      map.fitBounds(points.map((point) => [point.lat, point.lon] as [number, number]), { padding: [32, 32], maxZoom: 14, animate: false })
      hasFit.current = true
    }
  }, [map, points])
  return null
}