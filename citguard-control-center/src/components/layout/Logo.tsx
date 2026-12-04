import { Icon } from '../Icon'

export function Logo({ compact = false }: { compact?: boolean }) { return <div className="flex items-center gap-2.5"><span className="grid size-9 shrink-0 place-items-center rounded-lg bg-white/10 text-cyan-300"><Icon name="shield" size={22} strokeWidth={2}/></span>{!compact && <span className="text-[17px] font-extrabold tracking-tight text-white">CIT Guard</span>}</div> }
