import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { AppShell } from './components/layout/AppShell'
import { RequireAuth } from './hooks/useAuth'
import Dashboard from './pages/Dashboard'
import LoginPage from './pages/Login'
import { AlertsPage, AuditPage, DevicesPage, EventsPage, MonitoringPage, NotFound, OfficersPage, ReportsPage, SettingsPage, TripsPage } from './pages/Resources'
export default function App(){return <BrowserRouter><Routes><Route path="login" element={<LoginPage/>}/><Route element={<RequireAuth><AppShell/></RequireAuth>}><Route index element={<Dashboard/>}/><Route path="monitoring" element={<MonitoringPage/>}/><Route path="trips" element={<TripsPage/>}/><Route path="devices" element={<DevicesPage/>}/><Route path="alerts" element={<AlertsPage/>}/><Route path="events" element={<EventsPage/>}/><Route path="officers" element={<OfficersPage/>}/><Route path="reports" element={<ReportsPage/>}/><Route path="audit" element={<AuditPage/>}/><Route path="settings" element={<SettingsPage/>}/><Route path="*" element={<NotFound/>}/></Route></Routes></BrowserRouter>}
