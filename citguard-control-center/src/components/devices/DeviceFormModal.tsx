import { ImagePlus, X } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'

export function DeviceFormModal({
  error,
  submitting,
  onClose,
  onSubmit,
}: {
  error: string
  submitting: boolean
  onClose: () => void
  onSubmit: (payload: FormData) => void
}) {
  const [image, setImage] = useState<File | null>(null)
  const [preview, setPreview] = useState('')

  useEffect(() => {
    if (!image) {
      setPreview('')
      return
    }
    const url = URL.createObjectURL(image)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [image])

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    if (image) form.set('image', image)
    onSubmit(form)
  }

  return (
    <div className="fixed inset-0 z-100 grid place-items-center overflow-y-auto bg-slate-950/45 p-4 backdrop-blur-[1px]">
      <section role="dialog" aria-modal="true" aria-labelledby="device-form-title" className="my-auto w-full max-w-2xl overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl">
        <header className="flex items-start justify-between border-b border-slate-100 px-5 py-4">
          <div>
            <h2 id="device-form-title" className="text-base font-bold text-slate-800">Tambah Perangkat</h2>
            <p className="mt-1 text-xs text-slate-500">Daftarkan perangkat agar dapat dikenali oleh sistem MQTT.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Tutup" className="grid size-8 place-items-center rounded-lg text-slate-500 hover:bg-slate-100">
            <X size={18}/>
          </button>
        </header>

        <form onSubmit={submit} className="grid gap-4 p-5 sm:grid-cols-2">
          {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 sm:col-span-2">{error}</p>}

          <label className="text-xs font-semibold text-slate-700">
            Device ID <span className="text-red-500">*</span>
            <input name="device_id" required maxLength={32} placeholder="Contoh: CIT-002" className="mt-1.5 block h-10 w-full rounded-lg border border-slate-200 px-3 font-normal outline-none focus:border-blue-500"/>
            <span className="mt-1 block text-[10px] font-normal text-slate-400">Huruf, angka, garis bawah, atau strip. Samakan dengan ID pada topik MQTT.</span>
          </label>

          <label className="text-xs font-semibold text-slate-700">
            Nama perangkat <span className="text-red-500">*</span>
            <input name="name" required maxLength={100} placeholder="Contoh: Kendaraan Operasional 2" className="mt-1.5 block h-10 w-full rounded-lg border border-slate-200 px-3 font-normal outline-none focus:border-blue-500"/>
          </label>

          <label className="text-xs font-semibold text-slate-700">
            Tipe perangkat
            <select name="device_type" defaultValue="vehicle" className="mt-1.5 block h-10 w-full rounded-lg border border-slate-200 bg-white px-3 font-normal">
              <option value="vehicle">Kendaraan</option>
              <option value="iot_gateway">Gateway IoT</option>
              <option value="sensor">Sensor</option>
              <option value="other">Lainnya</option>
            </select>
          </label>

          <label className="text-xs font-semibold text-slate-700">
            Plat kendaraan <span className="font-normal text-slate-400">Opsional</span>
            <input name="vehicle_plate" maxLength={20} placeholder="B 1234 CIT" className="mt-1.5 block h-10 w-full rounded-lg border border-slate-200 px-3 font-normal outline-none focus:border-blue-500"/>
          </label>

          <label className="text-xs font-semibold text-slate-700">
            Pabrikan <span className="font-normal text-slate-400">Opsional</span>
            <input name="manufacturer" maxLength={100} placeholder="Contoh: Espressif" className="mt-1.5 block h-10 w-full rounded-lg border border-slate-200 px-3 font-normal outline-none focus:border-blue-500"/>
          </label>

          <label className="text-xs font-semibold text-slate-700">
            Model <span className="font-normal text-slate-400">Opsional</span>
            <input name="model" maxLength={100} placeholder="Contoh: ESP32 DevKit" className="mt-1.5 block h-10 w-full rounded-lg border border-slate-200 px-3 font-normal outline-none focus:border-blue-500"/>
          </label>

          <label className="text-xs font-semibold text-slate-700">
            Nomor seri <span className="font-normal text-slate-400">Opsional</span>
            <input name="serial_number" maxLength={80} placeholder="Nomor seri perangkat" className="mt-1.5 block h-10 w-full rounded-lg border border-slate-200 px-3 font-normal outline-none focus:border-blue-500"/>
          </label>

          <label className="text-xs font-semibold text-slate-700">
            Foto perangkat <span className="font-normal text-slate-400">Opsional · maks. 5 MB</span>
            <span className="mt-1.5 flex h-10 items-center gap-2 rounded-lg border border-slate-200 px-3 font-normal text-slate-500 hover:border-blue-400">
              <ImagePlus size={16}/>
              <span className="truncate">{image?.name || 'Pilih foto JPG, PNG, atau WebP'}</span>
              <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(event) => setImage(event.target.files?.[0] || null)}/>
            </span>
            {preview && <img src={preview} alt="Pratinjau perangkat" className="mt-2 h-28 w-full rounded-lg border border-slate-200 object-cover"/>}
          </label>

          <label className="text-xs font-semibold text-slate-700 sm:col-span-2">
            Catatan <span className="font-normal text-slate-400">Opsional</span>
            <textarea name="notes" rows={3} maxLength={5000} placeholder="Informasi tambahan tentang perangkat" className="mt-1.5 block w-full resize-y rounded-lg border border-slate-200 px-3 py-2 font-normal outline-none focus:border-blue-500"/>
          </label>

          <footer className="flex justify-end gap-2 border-t border-slate-100 pt-4 sm:col-span-2">
            <button type="button" onClick={onClose} className="soft-button">Batal</button>
            <button type="submit" disabled={submitting} className="inline-flex h-9 items-center rounded-lg bg-blue-700 px-4 text-xs font-bold text-white hover:bg-blue-800 disabled:opacity-50">
              {submitting ? 'Menyimpan...' : 'Simpan Perangkat'}
            </button>
          </footer>
        </form>
      </section>
    </div>
  )
}