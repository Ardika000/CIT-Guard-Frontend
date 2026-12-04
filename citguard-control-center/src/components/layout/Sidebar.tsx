import { X } from 'lucide-react'
import { NavLink } from 'react-router-dom'
import { Logo } from './Logo'

const nav = [
  ['/', 'Ringkasan', '/assets/icons/sidebar/ringkasan.png'],
  ['/monitoring', 'Pemantauan Aktif', '/assets/mobil/icon_sidebar_pemantauan.png'],
  ['/trips', 'Perjalanan', '/assets/mobil/icon_sidebar_perjalanan.png'],
  ['/devices', 'Perangkat', '/assets/icons/sidebar/perangkat.png'],
  ['/alerts', 'Peringatan', '/assets/icons/sidebar/peringatan.png'],
  ['/events', 'Event', '/assets/icons/sidebar/event.png'],
  ['/officers', 'Petugas', '/assets/icons/sidebar/petugas.png'],
  ['/reports', 'Laporan', '/assets/icons/sidebar/laporan.png'],
  ['/audit', 'Audit Log', '/assets/icons/sidebar/audit_log.png'],
  ['/settings', 'Pengaturan', '/assets/icons/sidebar/pengaturan.png'],
] as const
export function Sidebar({ open, close, alertCount }: { open: boolean; close: () => void; alertCount: number }) {
  const closeOnNavigate=()=>{if(!window.matchMedia('(min-width: 1024px)').matches)close()}
  return <><div className={`fixed inset-0 z-[60] bg-slate-950/35 transition-opacity lg:hidden ${open ? 'opacity-100' : 'pointer-events-none opacity-0'}`} onClick={close}/><aside className="fixed inset-y-0 left-0 z-[70] flex w-[210px] flex-col overflow-hidden bg-[linear-gradient(180deg,#0c2d55_0%,#0a2343_55%,#071d37_100%)] shadow-2xl" style={{left:open?'0px':'-210px'}}>
    <div className="flex h-[69px] items-center justify-between border-b border-white/8 px-5"><Logo/><button onClick={close} className="text-white/70"><X size={20}/></button></div>
    <nav className="sidebar-scroll relative z-10 flex-1 overflow-y-auto px-3 py-4">{nav.map(([to,label,iconSrc]) => <NavLink end={to === '/'} key={to} to={to} onClick={closeOnNavigate} className={({isActive}) => `group mb-1 flex h-[43px] items-center gap-3 rounded-lg px-3 py-3 text-[12px] transition ${isActive ? 'bg-[#1767c8] text-white shadow-[0_6px_18px_rgba(0,87,191,.34)]' : 'text-slate-200 hover:bg-white/8 hover:text-white'}`}><img src={iconSrc} alt="" className="size-[19px] object-contain"/><span className="flex-1">{label}</span>{to === '/alerts' && alertCount > 0 && <span className="grid min-w-5 place-items-center rounded-full bg-[#e83c4e] px-1.5 py-0.5 text-[9px] font-bold text-white">{alertCount}</span>}</NavLink>)}</nav>
    <div className="pointer-events-none relative mt-auto h-[220px] shrink-0 overflow-hidden"><div className="absolute inset-0 bg-gradient-to-t from-[#061a31] via-[#0b2b4e]/70 to-transparent"/><img src="/assets/mobil/armored_van_sidebar_bawah.png" alt="" className="absolute inset-x-0 bottom-0 w-full object-contain object-bottom"/></div>
  </aside></>
}
