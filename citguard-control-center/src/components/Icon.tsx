import {
  Activity,
  ArrowRight,
  Bell,
  Clock3,
  Cpu,
  FileText,
  Grid2X2,
  Map,
  Menu,
  RefreshCw,
  Route,
  Search,
  Settings,
  Shield,
  Signal,
  Truck,
  TriangleAlert,
  Users,
  X,
  type LucideIcon,
} from 'lucide-react'

export type IconName =
  | 'grid'
  | 'map'
  | 'route'
  | 'device'
  | 'alert'
  | 'activity'
  | 'users'
  | 'report'
  | 'shield'
  | 'settings'
  | 'search'
  | 'refresh'
  | 'bell'
  | 'menu'
  | 'close'
  | 'truck'
  | 'signal'
  | 'clock'
  | 'arrow'

const icons: Record<IconName, LucideIcon> = {
  grid: Grid2X2,
  map: Map,
  route: Route,
  device: Cpu,
  alert: TriangleAlert,
  activity: Activity,
  users: Users,
  report: FileText,
  shield: Shield,
  settings: Settings,
  search: Search,
  refresh: RefreshCw,
  bell: Bell,
  menu: Menu,
  close: X,
  truck: Truck,
  signal: Signal,
  clock: Clock3,
  arrow: ArrowRight,
}

export function Icon({
  name,
  size = 18,
  strokeWidth = 1.8,
  ...props
}: {
  name: IconName
  size?: number
  strokeWidth?: number
  className?: string
  'aria-hidden'?: boolean
}) {
  const LucideIcon = icons[name]
  return <LucideIcon size={size} strokeWidth={strokeWidth} {...props} />
}