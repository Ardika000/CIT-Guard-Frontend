import { Eye, EyeOff, LockKeyhole, Radio, ShieldCheck, UserRound } from 'lucide-react'
import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Logo } from '../components/layout/Logo'
import { useAuth } from '../hooks/useAuth'

export default function LoginPage() {
  const auth = useAuth(); const navigate = useNavigate(); const location = useLocation()
  const [username, setUsername] = useState(''); const [password, setPassword] = useState('')
  const [show, setShow] = useState(false); const [error, setError] = useState(''); const [loading, setLoading] = useState(false)
  useEffect(() => { if (auth.state === 'authenticated') navigate('/', { replace: true }) }, [auth.state, navigate])
  const submit = async (event: FormEvent) => {
    event.preventDefault(); setError(''); setLoading(true)
    try { await auth.login(username.trim(), password); navigate((location.state as { from?: string } | null)?.from || '/', { replace: true }) }
    catch { setError('Username atau password tidak valid.') }
    finally { setLoading(false) }
  }
  return <main className="grid min-h-screen bg-[#f3f6fb] lg:grid-cols-[1.05fr_.95fr]">
    <section className="relative hidden overflow-hidden bg-[radial-gradient(circle_at_30%_25%,#1b5d9e_0%,#0c315c_42%,#071d38_100%)] p-12 text-white lg:flex lg:flex-col">
      <div className="relative z-10"><Logo/><p className="mt-16 text-xs font-bold uppercase tracking-[.22em] text-blue-300">Command & Monitoring Platform</p><h1 className="mt-4 max-w-xl text-4xl font-extrabold leading-[1.15] tracking-[-.035em]">Kendalikan armada CIT dengan satu pusat operasi.</h1><p className="mt-5 max-w-lg text-sm leading-7 text-blue-100/75">Pantau posisi kendaraan, perjalanan, perangkat IoT, dan peringatan keamanan secara real-time.</p><div className="mt-10 flex gap-3"><Feature icon={<Radio size={18}/>} text="Telemetri real-time"/><Feature icon={<ShieldCheck size={18}/>} text="Audit terverifikasi"/></div></div>
      <div className="absolute inset-x-0 bottom-0 h-[38%] opacity-30"><div className="absolute inset-x-0 bottom-0 h-36 bg-[linear-gradient(transparent,#0c5796)]"/><div className="absolute bottom-20 left-0 right-0 flex items-end gap-3 px-8">{[65,110,78,145,90,125,72,165,105,140,84].map((h,i)=><i key={i} className="flex-1 bg-blue-200/35" style={{height:h}}/>)}</div></div>
      <svg className="absolute bottom-9 right-12 w-[56%] text-blue-200/45" viewBox="0 0 460 190"><path fill="currentColor" d="M35 73h245l72 54h57v47H10v-72h25zm55 83a34 34 0 1 0 68 0 34 34 0 0 0-68 0m218 0a34 34 0 1 0 68 0 34 34 0 0 0-68 0M73 91v43h183V91z"/><path fill="#b9daf3" opacity=".55" d="m286 88 53 38h-53z"/></svg>
    </section>
    <section className="flex items-center justify-center p-6 sm:p-10"><div className="w-full max-w-[420px]"><div className="mb-9 lg:hidden"><div className="inline-flex rounded-xl bg-[#0b2b50] p-3"><Logo/></div></div><p className="text-xs font-bold uppercase tracking-[.18em] text-blue-600">Selamat datang kembali</p><h2 className="mt-3 text-3xl font-extrabold tracking-[-.035em] text-[#12213b]">Masuk ke Control Center</h2><p className="mt-2 text-sm text-slate-500">Gunakan akun operator yang terdaftar pada sistem.</p>
      <form onSubmit={submit} className="mt-8 space-y-5"><label className="block text-xs font-bold text-slate-600">Username<div className="mt-2 flex h-12 items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 shadow-sm focus-within:border-blue-500 focus-within:ring-4 focus-within:ring-blue-50"><UserRound size={17} className="text-slate-400"/><input autoComplete="username" required value={username} onChange={e=>setUsername(e.target.value)} className="h-full flex-1 bg-transparent text-sm outline-none" placeholder="operator"/></div></label><label className="block text-xs font-bold text-slate-600">Password<div className="mt-2 flex h-12 items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 shadow-sm focus-within:border-blue-500 focus-within:ring-4 focus-within:ring-blue-50"><LockKeyhole size={17} className="text-slate-400"/><input autoComplete="current-password" required type={show?'text':'password'} value={password} onChange={e=>setPassword(e.target.value)} className="h-full flex-1 bg-transparent text-sm outline-none" placeholder="Masukkan password"/><button type="button" onClick={()=>setShow(!show)} className="text-slate-400" aria-label={show?'Sembunyikan password':'Tampilkan password'}>{show?<EyeOff size={17}/>:<Eye size={17}/>}</button></div></label>{error&&<p role="alert" className="rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-xs font-medium text-red-600">{error}</p>}<button disabled={loading} className="h-12 w-full rounded-xl bg-[#1767c8] text-sm font-bold text-white shadow-[0_10px_24px_rgba(23,103,200,.24)] transition hover:bg-[#1259ae] disabled:opacity-60">{loading?'Memverifikasi…':'Masuk ke Dashboard'}</button></form><p className="mt-8 text-center text-[11px] text-slate-400">Akses dibatasi untuk petugas yang berwenang.</p>
    </div></section>
  </main>
}
function Feature({icon,text}:{icon:ReactNode;text:string}){return <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-xs font-semibold text-blue-50 backdrop-blur">{icon}{text}</div>}
