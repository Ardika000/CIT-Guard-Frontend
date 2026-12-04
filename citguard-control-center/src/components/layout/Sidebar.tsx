import { NavLink } from 'react-router-dom'
import { Icon, type IconName } from '../Icon'
import { Logo } from './Logo'

const nav = [
  ['/', 'Ringkasan', 'grid'],
  ['/monitoring', 'Pemantauan Aktif', 'map'],
  ['/trips', 'Perjalanan', 'route'],
  ['/devices', 'Perangkat', 'device'],
  ['/alerts', 'Peringatan', 'alert'],
  ['/events', 'Event', 'activity'],
  ['/officers', 'Petugas', 'users'],
  ['/reports', 'Laporan', 'report'],
  ['/audit', 'Audit Log', 'shield'],
  ['/settings', 'Pengaturan', 'settings'],
] as const
export function Sidebar({ open, close, alertCount }: { open: boolean; close: () => void; alertCount: number }) {
  const closeOnNavigate=()=>{if(!window.matchMedia('(min-width: 1024px)').matches)close()}
  return <><div className={`fixed inset-0 z-[60] bg-slate-950/35 transition-opacity lg:hidden ${open ? 'opacity-100' : 'pointer-events-none opacity-0'}`} onClick={close}/><aside className="fixed inset-y-0 left-0 z-[70] flex w-[210px] flex-col overflow-hidden bg-[linear-gradient(180deg,#0c2d55_0%,#0a2343_55%,#071d37_100%)] shadow-2xl" style={{left:open?'0px':'-210px'}}>
    <div className="flex h-[69px] items-center border-b border-white/8 px-5"><Logo/></div>
    <nav className="sidebar-scroll relative z-10 flex-1 overflow-y-auto px-3 py-4">{nav.map(([to,label,iconName]) => <NavLink end={to === '/'} key={to} to={to} onClick={closeOnNavigate} className={({isActive}) => `group mb-1 flex h-[43px] items-center gap-3 rounded-lg px-3 py-3 text-[12px] transition ${isActive ? 'bg-[#1767c8] text-white shadow-[0_6px_18px_rgba(0,87,191,.34)]' : 'text-slate-200 hover:bg-white/8 hover:text-white'}`}><Icon name={iconName as IconName} size={19}/><span className="flex-1">{label}</span>{to === '/alerts' && alertCount > 0 && <span className="grid min-w-5 place-items-center rounded-full bg-[#e83c4e] px-1.5 py-0.5 text-[9px] font-bold text-white">{alertCount}</span>}</NavLink>)}</nav>
    <div className="pointer-events-none relative mt-auto h-[220px] shrink-0 overflow-hidden"><div className="absolute inset-0 bg-gradient-to-t from-[#061a31] via-[#0b2b4e]/70 to-transparent"/><img src="/assets/mobil/armored_van_sidebar_bawah.png" alt="" className="absolute inset-x-0 bottom-0 w-full object-contain object-bottom"/></div>
  </aside></>
}
