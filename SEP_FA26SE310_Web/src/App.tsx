import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Page } from './types'
import OperationsPage from './pages/OperationsPage'
import AdminLoginScreen from './AdminLoginScreen'
import { loginAdmin, logoutAdmin, refreshAdminSession, type AdminSession } from './services/auth'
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

const nav: { id: Page; icon: string; label: string }[] = [
  { id: 'overview', icon: '▦', label: 'Tổng quan' },
  { id: 'semesters', icon: '▦', label: 'Học kỳ' },
  { id: 'trips', icon: '↔', label: 'Quản lý chuyến xe' },
  { id: 'routes', icon: '⌖', label: 'Tuyến & điểm dừng' },
  { id: 'vehicles', icon: '▣', label: 'Quản lý xe' },
  { id: 'users', icon: '♙', label: 'Người dùng' },
  { id: 'incident-reports', icon: '⚑', label: 'Báo cáo sự cố' },
  { id: 'statistics', icon: '▥', label: 'Thống kê' },
]

export default function App() {
  const [adminSession, setAdminSession] = useState<AdminSession | null>(null)
  const sessionRef = useRef<AdminSession | null>(null)
  const refreshRef = useRef<Promise<AdminSession> | null>(null)
  const signingOutRef = useRef(false)
  const [isSigningOut, setIsSigningOut] = useState(false)
  const [logoutWarning, setLogoutWarning] = useState('')
  const [page, setPage] = useState<Page>('overview')
  const [mobileNav, setMobileNav] = useState(false)

  const updateAdminSession = useCallback((session: AdminSession | null) => {
    sessionRef.current = session
    setAdminSession(session)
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
      signingOutRef.current = false
      setIsSigningOut(false)
    }
  }

  if (!adminSession) return <AdminLoginScreen notice={logoutWarning} onLogin={async (username, password) => { setLogoutWarning(''); updateAdminSession(await loginAdmin(username, password)) }} />

  return <SemesterProvider request={apiGet}><div className="app-shell">
    <aside className={`sidebar ${mobileNav ? 'sidebar-open' : ''}`}>
      <a className="brand" href="#" onClick={(event) => { event.preventDefault(); setPage('overview') }}><span className="brand-mark">S</span><span>Seat<span className="brand-light">Chain</span></span></a>

      <nav id="admin-navigation" aria-label="Điều hướng quản trị">{nav.map((item) => <button key={item.id} className={`nav-item ${page === item.id ? 'selected' : ''}`} onClick={() => { setPage(item.id); setMobileNav(false) }}><span className="nav-icon">{item.icon}</span>{item.label}</button>)}</nav>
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
 if(page==='semesters')return <SemestersPage write={write}/>
 if(page==='users')return <UsersPage request={request} write={write} download={download}/>
 if(page==='vehicles')return <VehiclesPage request={request} write={write}/>
 return <><SemesterSelector/>{loading?<p role="status">Đang tải…</p>:error?null:!semester?<p>Chọn hoặc tạo học kỳ.</p>:<div key={selectedId}>
 {page==='incident-reports'?<IncidentReportsPage request={scoped} write={write}/>:page==='statistics'?<StatisticsPage/>:<OperationsPage page={page} request={scoped} write={write}/>}
 </div>}</>
}