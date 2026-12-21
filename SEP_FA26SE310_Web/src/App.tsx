import {lazy,Suspense} from 'react'
const TrackingPage=lazy(()=>import('./pages/TrackingPage'))
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Page } from './types'
import logo from './assets/logo.png'
import OperationsPage from './pages/OperationsPage'
import AdminLoginScreen from './AdminLoginScreen'
import { loginAdmin, loginAdminGoogle, logoutAdmin, refreshAdminSession, type AdminSession } from './services/auth'
import { createAdminDownload, createAdminGet, createAdminWrite } from './services/apiClient'
import UsersPage from './pages/UsersPage'
import VehiclesPage from './pages/VehiclesPage'
import IncidentReportsPage from './pages/IncidentReportsPage'
import StatisticsPage from './pages/StatisticsPage'
import CancellationRequestAlerts from './components/CancellationRequestAlerts'
import SemestersPage from './pages/SemestersPage'
import { SemesterProvider, SemesterSelector, useSemester } from './context/SemesterContext'
import type { AdminGet, AdminWrite, AdminDownload } from './services/apiClient'
import './styles/semesters.css'
import RolesPage from './pages/RolesPage'

const ADMIN_SESSION_KEY = 'seatChain.adminSession'

const nav: { id: Page; icon: string; label: string }[] = [
  { id: 'tracking', icon: '⌖', label: 'Theo dõi xe' },
  { id: 'overview', icon: '▦', label: 'Tổng quan' },
  { id: 'semesters', icon: '▦', label: 'Học kỳ' },
  { id: 'trips', icon: '↔', label: 'Quản lý chuyến xe' },
  { id: 'routes', icon: '⌖', label: 'Tuyến & điểm dừng' },
  { id: 'vehicles', icon: '▣', label: 'Quản lý xe' },
  { id: 'users', icon: '♙', label: 'Người dùng' },
  { id: 'roles', icon: '⚙', label: 'Vai trò & quyền' },
  { id: 'incident-reports', icon: '⚑', label: 'Báo cáo sự cố' },
  { id: 'statistics', icon: '▥', label: 'Thống kê' },
]

const pageRoutes: Record<Page, string> = {
  tracking: 'tracking',
  overview: 'overview',
  semesters: 'semesters',
  trips: 'trips',
  routes: 'routes',
  vehicles: 'vehicles',
  users: 'users',
  roles: 'roles',
  'incident-reports': 'reports',
  statistics: 'statistics',
}

const routePages: Record<string, Page> = Object.fromEntries(
  Object.entries(pageRoutes).map(([page, route]) => [route, page as Page]),
)

function pageFromPathname(pathname: string): Page {
  const segment = pathname.startsWith('/dashboard/') ? pathname.slice('/dashboard/'.length) : ''
  return routePages[segment] || 'overview'
}

function dashboardPath(page: Page): string {
  return `/dashboard/${pageRoutes[page]}`
}

function readStoredSession(): AdminSession | null {
  try {
    const raw = sessionStorage.getItem(ADMIN_SESSION_KEY)
    if (!raw) return null
    const session = JSON.parse(raw) as AdminSession
    return session.roles?.includes('ADMIN') ? session : null
  } catch {
    sessionStorage.removeItem(ADMIN_SESSION_KEY)
    return null
  }
}

function replacePath(path: string) {
  if (window.location.pathname !== path) window.history.replaceState(null, '', path)
}

function pushPath(path: string) {
  if (window.location.pathname !== path) window.history.pushState(null, '', path)
}

export default function App() {
  const [adminSession, setAdminSession] = useState<AdminSession | null>(() => readStoredSession())
  const sessionRef = useRef<AdminSession | null>(adminSession)
  const refreshRef = useRef<Promise<AdminSession> | null>(null)
  const signingOutRef = useRef(false)
  const [isSigningOut, setIsSigningOut] = useState(false)
  const [logoutWarning, setLogoutWarning] = useState('')
  const [page, setPage] = useState<Page>(() => pageFromPathname(window.location.pathname))
  const [mobileNav, setMobileNav] = useState(false)

  const updateAdminSession = useCallback((session: AdminSession | null) => {
    sessionRef.current = session
    setAdminSession(session)
    if (session) sessionStorage.setItem(ADMIN_SESSION_KEY, JSON.stringify(session))
    else sessionStorage.removeItem(ADMIN_SESSION_KEY)
  }, [])

  const refreshSession = useCallback((): Promise<AdminSession> => {
    const current = sessionRef.current
    if (!current || signingOutRef.current) return Promise.reject(new Error('Phiên đăng nhập không khả dụng. Vui lòng đăng nhập lại.'))
    if (refreshRef.current) return refreshRef.current
    const pending = refreshAdminSession(current).then(session => {
      if (sessionRef.current !== current) throw new Error('Phiên đăng nhập đã thay đổi.')
      updateAdminSession(session)
      return session
    }).finally(() => {
      if (refreshRef.current === pending) refreshRef.current = null
    })
    refreshRef.current = pending
    return pending
  }, [updateAdminSession])

  const apiGet = useMemo(() => createAdminGet(() => sessionRef.current, refreshSession), [refreshSession])
  const apiWrite = useMemo(() => createAdminWrite(() => sessionRef.current, refreshSession), [refreshSession])
  const apiDownload = useMemo(() => createAdminDownload(() => sessionRef.current, refreshSession), [refreshSession])

  useEffect(() => {
    if (!adminSession) {
      replacePath('/login')
      return
    }
    if (!window.location.pathname.startsWith('/dashboard/')) {
      replacePath(dashboardPath(page))
    }
  }, [adminSession, page])

  useEffect(() => {
    const handlePopState = () => {
      if (adminSession) setPage(pageFromPathname(window.location.pathname))
    }
    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [adminSession])

  useEffect(() => {
    sessionRef.current = adminSession
  }, [adminSession])

  useEffect(() => {
    if (!adminSession?.expiresAt || isSigningOut) return
    let cancelled = false
    const refreshIn = Math.max(0, adminSession.expiresAt - Date.now() - 60_000)
    const timer = window.setTimeout(() => {
      if (signingOutRef.current) return
      void refreshSession().catch(() => {
        if (!cancelled && !signingOutRef.current && sessionRef.current === adminSession) updateAdminSession(null)
      })
    }, refreshIn)
    return () => { cancelled = true; window.clearTimeout(timer) }
  }, [adminSession, isSigningOut, refreshSession, updateAdminSession])

  async function handleSignOut() {
    const original = sessionRef.current
    if (!original || signingOutRef.current) return
    signingOutRef.current = true
    setIsSigningOut(true)
    setLogoutWarning('')
    try {
      const pending = refreshRef.current
      const session = pending ? await pending.catch(() => original) : original
      await logoutAdmin(session)
    } catch {
      setLogoutWarning('Đã thoát trên thiết bị. Máy chủ chưa xác nhận đăng xuất.')
    } finally {
      updateAdminSession(null)
      refreshRef.current = null
      setPage('overview')
      setMobileNav(false)
      replacePath('/login')
      signingOutRef.current = false
      setIsSigningOut(false)
    }
  }

  if (!adminSession) return <AdminLoginScreen
    notice={logoutWarning}
    onLogin={async (username, password) => {
      setLogoutWarning('')
      const session = await loginAdmin(username, password)
      updateAdminSession(session)
      pushPath(dashboardPath(page))
    }}
    onGoogleLogin={async accessToken => {
      setLogoutWarning('')
      const session = await loginAdminGoogle(accessToken)
      updateAdminSession(session)
      pushPath(dashboardPath(page))
    }}
  />

  return <SemesterProvider request={apiGet}><div className="app-shell">
    <aside className={`sidebar ${mobileNav ? 'sidebar-open' : ''}`}>
      <a className="brand" href="#" onClick={(event) => { event.preventDefault(); setPage('overview'); pushPath(dashboardPath('overview')) }}><img className="brand-logo" src={logo} alt="FPT University" /><span>Seat<span className="brand-light">Chain</span></span></a>

      <nav id="admin-navigation" aria-label="Điều hướng quản trị">{nav.map((item) => <button key={item.id} className={`nav-item ${page === item.id ? 'selected' : ''}`} onClick={() => { setPage(item.id); pushPath(dashboardPath(item.id)); setMobileNav(false) }}><span className="nav-icon">{item.icon}</span>{item.label}</button>)}</nav>
      <div className="sidebar-bottom">
        <button type="button" className="nav-item sidebar-signout" disabled={isSigningOut} aria-busy={isSigningOut} onClick={() => { void handleSignOut() }}><span className="nav-icon" aria-hidden="true">↪</span>{isSigningOut ? 'Đang đăng xuất…' : 'Đăng xuất'}</button>
        <div className="user-row"><div className="avatar">AD</div><div><strong>{adminSession.fullName}</strong><small>{adminSession.email}</small></div></div>
      </div>
    </aside>
    {mobileNav && <button className="backdrop" aria-label="Đóng menu" onClick={() => setMobileNav(false)} />}
    <CancellationRequestAlerts request={apiGet} write={apiWrite}/>
    <main className="main-area">

      <div className="content">
        <button type="button" className="mobile-menu content-menu" aria-label={mobileNav ? 'Đóng menu' : 'Mở menu'} aria-controls="admin-navigation" aria-expanded={mobileNav} onClick={() => setMobileNav(value => !value)}>☰</button>
        <AdminContent page={page} request={apiGet} write={apiWrite} download={apiDownload}/>
      </div>
    </main>
  </div></SemesterProvider>
}

function AdminContent({page,request,write,download}:{page:Page;request:AdminGet;write:AdminWrite;download:AdminDownload}){
 const {request:scoped,selectedId,semester,loading,error}=useSemester()
 if(page==='tracking')return <Suspense fallback={<p>Đang tải…</p>}><TrackingPage request={request} write={write}/></Suspense>
 if(page==='semesters')return <SemestersPage write={write}/>
 if(page==='users')return <UsersPage request={request} write={write} download={download}/>
 if(page==='vehicles')return <VehiclesPage request={request} write={write}/>
 if(page==='roles')return <RolesPage request={request} write={write}/>
 return <><SemesterSelector/>{loading?<p role="status">Đang tải…</p>:error?null:!semester?<p>Chọn hoặc tạo học kỳ.</p>:<div key={selectedId}>
 {page==='incident-reports'?<IncidentReportsPage request={scoped} write={write}/>:page==='statistics'?<StatisticsPage/>:<OperationsPage page={page} request={scoped} write={write}/>}
 </div>}</>
}
