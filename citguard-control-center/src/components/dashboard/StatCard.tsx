import type { LucideIcon } from 'lucide-react'

type StatTone = 'blue' | 'green' | 'violet' | 'red'

const iconTone: Record<StatTone, string> = {
	blue: 'bg-blue-50 text-blue-600',
	green: 'bg-emerald-50 text-emerald-600',
	violet: 'bg-violet-50 text-violet-600',
	red: 'bg-red-50 text-red-600',
}

export function StatCard({ icon: Icon, label, value, detail, tone }: {
	icon: LucideIcon
	label: string
	value: string | number
	detail: string
	tone: StatTone
}) {
	return <section className="card min-h-[126px] p-4 sm:p-5">
		<div className="flex items-start justify-between gap-3">
			<div className="min-w-0">
				<p className="text-xs font-medium text-slate-500">{label}</p>
				<p className="mt-2 text-2xl font-bold tracking-tight text-slate-900">{value}</p>
			</div>
			<span className={`grid size-10 shrink-0 place-items-center rounded-xl ${iconTone[tone]}`}>
				<Icon size={20} strokeWidth={1.8} />
			</span>
		</div>
		<p className="mt-3 flex items-center gap-1.5 text-[11px] leading-4 text-slate-500">
			<i className="status-dot bg-emerald-500" />
			<span>{detail}</span>
		</p>
	</section>
}
