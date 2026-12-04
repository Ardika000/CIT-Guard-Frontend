import { ChevronDown, LogOut, ShieldCheck } from 'lucide-react'
import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useHealth } from '../../hooks/useQueries'
import { useSocket } from '../../hooks/useSocket'
import { useAuth } from '../../hooks/useAuth'
import { Icon } from '../Icon'

export function Header({ menuOpen, toggleMenu, openSearch, alertCount }: { menuOpen: boolean; toggleMenu: () => void; openSearch: () => void; alertCount: number }) {
  const qc = useQueryClient(); const health = useHealth(); const socket = useSocket(); const auth = useAuth(); const [profileOpen,setProfileOpen]=useState(false)
  const initials=(auth.user?.display_name||'Operator').split(/\s+/).map(v=>v[0]).join('').slice(0,2).toUpperCase()
  return <header className="sticky top-0 z-50 flex min-h-[69px] items-center gap-4 border-b border-[#e2e9f2] bg-white/95 px-4 backdrop-blur md:px-6">
    <button onClick={toggleMenu} className="soft-button size-10 p-0" aria-label={menuOpen ? 'Tutup sidebar' : 'Buka sidebar'} aria-expanded={menuOpen} title={menuOpen ? 'Tutup sidebar' : 'Buka sidebar'}><Icon name={menuOpen ? 'close' : 'menu'} size={19}/></button>
    <div className="min-w-0 flex-1"><h1 className="truncate text-[18px] font-extrabold tracking-[-.025em] text-[#13243e] md:text-[20px]">CIT Guard Control Center</h1><p className="hidden text-[10px] text-slate-500 sm:block">Pemantauan armada pengangkut uang tunai secara real-time</p></div>
    <button onClick={openSearch} className="hidden h-10 w-[310px] items-center gap-2 rounded-xl border border-[#dce4ef] bg-white px-3 text-left text-xs text-slate-400 shadow-sm xl:flex"><Icon name="search" size={16}/><span className="flex-1 truncate">Cari kendaraan, trip, atau perangkat...</span><kbd className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[9px]">Ctrl + K</kbd></button>
    <div className="hide-mobile hidden items-center gap-5 xl:flex"><span className="flex items-center gap-2 text-[10px] font-medium text-slate-600"><i className={`status-dot ${health.data?.status === 'ok' && !health.isError ? '' : 'offline'}`}/>{health.data?.status === 'ok' && !health.isError ? 'Server Online' : 'Server Offline'}</span><span className="flex items-center gap-2 text-[10px] font-medium text-slate-600"><i className={`status-dot ${socket.connected ? '' : 'offline'}`}/>{socket.connected ? 'Socket.IO Aktif' : socket.reconnecting ? 'Menghubungkan…' : 'Socket.IO Terputus'}</span></div>
    <button onClick={() => qc.invalidateQueries()} className="soft-button size-10 p-0" aria-label="Muat ulang"><Icon name="refresh" size={18}/></button>
    <button className="soft-button relative size-10 p-0" aria-label="Notifikasi"><Icon name="bell" size={19} className="text-slate-600" />{alertCount > 0 && <span className="absolute -right-1 -top-1 grid size-4 place-items-center rounded-full bg-red-500 text-[8px] font-bold text-white">{Math.min(alertCount,9)}</span>}</button>
    <div className="relative hidden sm:block"><button onClick={()=>setProfileOpen(!profileOpen)} className="flex items-center gap-2"><span className="grid size-9 place-items-center rounded-full bg-blue-50 text-blue-700 ring-2 ring-slate-100"><Icon name="users" size={17}/></span><span className="hide-mobile max-w-24 truncate text-xs font-semibold text-slate-700">{auth.user?.display_name||'Operator'}</span><ChevronDown size={14} className={`hide-mobile text-slate-400 transition ${profileOpen?'rotate-180':''}`}/></button>{profileOpen&&<div className="absolute right-0 top-12 w-56 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl"><div className="border-b border-slate-100 px-4 py-3"><b className="block truncate text-xs text-slate-700">{auth.user?.display_name}</b><span className="mt-1 flex items-center gap-1 text-[10px] capitalize text-slate-400"><ShieldCheck size={11}/>{auth.user?.role}</span></div><button onClick={async()=>{await auth.logout();qc.clear()}} className="flex w-full items-center gap-2 px-4 py-3 text-left text-xs font-semibold text-red-600 hover:bg-red-50"><LogOut size={14}/>Keluar</button></div>}</div>
  </header>
}
