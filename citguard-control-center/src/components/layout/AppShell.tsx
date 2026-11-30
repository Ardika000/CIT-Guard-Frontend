import { useCallback, useEffect, useState, type CSSProperties } from 'react'
import { Outlet } from 'react-router-dom'
import { useAlerts } from '../../hooks/useQueries'
import { useSocket } from '../../hooks/useSocket'
import { Sidebar } from './Sidebar'
import { Header } from './Header'
import { GlobalSearch } from './GlobalSearch'
import { AlertTriangle, X } from 'lucide-react'
export function AppShell(){const [menu,setMenu]=useState(()=>window.matchMedia('(min-width: 1024px)').matches);const [search,setSearch]=useState(false);const alerts=useAlerts('open');const socket=useSocket();const closeSearch=useCallback(()=>setSearch(false),[])
  useEffect(()=>{const fn=(e:KeyboardEvent)=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();setSearch(value=>!value)}};window.addEventListener('keydown',fn);return()=>window.removeEventListener('keydown',fn)},[])
  useEffect(()=>{const media=window.matchMedia('(min-width: 1024px)');const sync=()=>setMenu(media.matches);media.addEventListener('change',sync);return()=>media.removeEventListener('change',sync)},[])
return <div className="min-h-screen bg-[#f3f6fb]"><Sidebar open={menu} close={()=>setMenu(false)} alertCount={alerts.data?.length||0}/><div style={{paddingLeft:window.matchMedia('(min-width: 1024px)').matches&&menu?210:0}}><Header menuOpen={menu} toggleMenu={()=>setMenu(value=>!value)} openSearch={()=>setSearch(true)} alertCount={alerts.data?.length||0}/><main className="page-pad p-5"><Outlet/></main></div><GlobalSearch open={search} close={closeSearch}/><div className="fixed bottom-5 right-5 z-[110] flex w-[350px] max-w-[calc(100vw-40px)] flex-col gap-2">{socket.toasts.map(t=><div key={t.id} className="flex gap-3 rounded-xl border border-red-100 bg-white p-4 shadow-xl"><span className="grid size-9 shrink-0 place-items-center rounded-full bg-red-50 text-red-500"><AlertTriangle size={18}/></span><div className="flex-1"><b className="text-sm text-slate-800">{t.title}</b><p className="mt-1 text-xs leading-relaxed text-slate-500">{t.message}</p></div><button onClick={()=>socket.dismiss(t.id)}><X size={15}/></button></div>)}</div></div>}
