import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import App from './App'
import { AuthProvider } from './hooks/useAuth'
import { SocketProvider } from './hooks/useSocket'
import './index.css'
const queryClient=new QueryClient({defaultOptions:{queries:{staleTime:10_000,retry:1,refetchOnWindowFocus:false}}})
createRoot(document.getElementById('root')!).render(<StrictMode><QueryClientProvider client={queryClient}><AuthProvider><SocketProvider><App/></SocketProvider></AuthProvider></QueryClientProvider></StrictMode>)
