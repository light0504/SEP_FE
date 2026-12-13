import { useEffect, useState } from 'react'
import type { Page } from '../types'
import { invalidateAdminReferenceCache, type AdminGet, type AdminWrite } from '../services/apiClient'
import type { ApiRoute, ApiTrip, CalendarSlotSummary, StopInfo, Vehicle, StaffMember, TripCreatePreset } from '../types/transport'
import Modal from '../components/Modal'
import TripCreateForm from '../components/TripCreateForm'
import WeeklyTripCalendar from '../components/WeeklyTripCalendar'
import { addDays, startOfWeek, todayVN } from '../utils/calendar'
import TransportDirectory from '../components/TransportDirectory'
import '../styles/operations.css'
import { useSemester } from '../context/SemesterContext'

type FormKind = 'trip' | null
interface Overview { routes: number; stops: number; trips: number; booked: number }
const message = (error: unknown) => error instanceof Error ? error.message : 'Không thể xử lý yêu cầu.'

export default function OperationsPage({ page, request, write }: { page: Exclude<Page, 'users' | 'vehicles' | 'incident-reports' | 'statistics' | 'semesters'>; request: AdminGet; write: AdminWrite }) {
  const { semester } = useSemester()
  const [routes, setRoutes] = useState<ApiRoute[]>([])
  const [stops, setStops] = useState<StopInfo[]>([])
  const [trips, setTrips] = useState<CalendarSlotSummary[]>([])
  const [vehicles, setVehicles] = useState<Vehicle[]>([])
  const [staff, setStaff] = useState<StaffMember[]>([])
  const [week, setWeek] = useState(() => startOfWeek(semester && (todayVN() < semester.startDate || todayVN() > semester.endDate) ? semester.startDate : todayVN()))
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const [overview, setOverview] = useState<Overview | null>(null)
  const [overviewError, setOverviewError] = useState('')
  const [form, setForm] = useState<FormKind>(null)
  const [tripPreset, setTripPreset] = useState<TripCreatePreset | null>(null)
  const [catalogLoading, setCatalogLoading] = useState(false)
  const [catalogError, setCatalogError] = useState('')
  const [catalogAttempt, setCatalogAttempt] = useState(0)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true); setError('')
    if (page === 'routes') {
      void Promise.allSettled([
        request<ApiRoute[]>('/admin/routes', controller.signal).then(rows => { if (!controller.signal.aborted) setRoutes(rows) }),
        request<StopInfo[]>('/admin/stops', controller.signal).then(rows => { if (!controller.signal.aborted) setStops(rows) }),
      ]).then(results => {
        if (controller.signal.aborted) return
        const failure = results.find(result => result.status === 'rejected')
        if (failure?.status === 'rejected') setError(message(failure.reason))
        setLoading(false)
      })
    } else {
      setTrips([])
      void request<CalendarSlotSummary[]>('/admin/trips?from=' + week + '&to=' + addDays(week, 6), controller.signal)
        .then(rows => { if (!controller.signal.aborted) setTrips(rows) })
        .catch(reason => { if (!controller.signal.aborted) setError(message(reason)) })
        .finally(() => { if (!controller.signal.aborted) setLoading(false) })
    }
    return () => controller.abort()
  }, [request, attempt, page, week])

  useEffect(() => {
    if (page !== 'overview') return
    const controller = new AbortController(); setOverviewError(''); setOverview(null)
    void request<Overview>('/admin/overview', controller.signal)
      .then(value => { if (!controller.signal.aborted) setOverview(value) })
      .catch(reason => { if (!controller.signal.aborted) setOverviewError(message(reason)) })
    return () => controller.abort()
  }, [request, attempt, page])

  useEffect(() => {
    if (!form) return
    const controller = new AbortController(); setCatalogLoading(true); setCatalogError('')
    void Promise.all([
      request<ApiRoute[]>('/admin/routes', controller.signal),
      request<Vehicle[]>('/admin/vehicles', controller.signal),
      request<StaffMember[]>('/admin/staff', controller.signal),
    ]).then(([routeData, vehicleData, staffData]) => {
      if (!controller.signal.aborted) { setRoutes(routeData); setVehicles(vehicleData); setStaff(staffData) }
    }).catch(reason => { if (!controller.signal.aborted) setCatalogError(message(reason)) })
      .finally(() => { if (!controller.signal.aborted) setCatalogLoading(false) })
    return () => controller.abort()
  }, [request, form, catalogAttempt])

  useEffect(() => {
    const updated = () => setAttempt(value => value + 1)
    window.addEventListener('fbus:cancellation-reviewed', updated)
    window.addEventListener('fbus:schedule-updated', updated)
    return () => { window.removeEventListener('fbus:cancellation-reviewed', updated); window.removeEventListener('fbus:schedule-updated', updated) }
  }, [])

  const open = () => { setNotice(''); setTripPreset(null); setCatalogLoading(true); setCatalogError(''); setForm('trip') }
  const close = () => { if (!busy) { setForm(null); setTripPreset(null) } }
  const arrangeTrip = (preset: TripCreatePreset) => {
    if (busy) return
    setTripPreset(preset); setNotice(''); setCatalogLoading(true); setCatalogError(''); setForm('trip')
  }
  async function toggle(trip: ApiTrip): Promise<ApiTrip> {
    if (busy) throw new Error('Đang xử lý yêu cầu khác.')
    setBusy(true); setNotice(''); setError('')
    try {
      return await write<ApiTrip>('PUT', `/admin/trips/${trip.tripId}/status`, { status: trip.status === 'PAUSED' ? 'SCHEDULED' : 'PAUSED' })
    } catch (reason) { setError(message(reason)); throw reason }
    finally { setBusy(false) }
  }
  if (page === 'routes') return <TransportDirectory routes={routes} stops={stops} request={request} write={write} loading={loading} error={error} onReload={() => { invalidateAdminReferenceCache(['/admin/routes', '/admin/stops']); setAttempt(value => value + 1) }} />

  return <>
    <div className="operation-toolbar">
      <button className="secondary-button" disabled={loading || busy} onClick={() => setAttempt(value => value + 1)}>Tải lại</button>
      <div><button className="primary-button" disabled={busy} onClick={open}>Tạo chuyến</button></div>
    </div>
    {notice ? <p role="status" className="operation-notice">{notice}</p> : null}
    {page === 'overview' ? <>
      {overviewError ? <p role="alert" className="operation-error">{overviewError}</p> : null}
      <section className="metric-grid">
        {[['Tuyến xe', overview?.routes], ['Chuyến xe', overview?.trips], ['Điểm dừng', overview?.stops], ['Chỗ đang giữ', overview?.booked]].map(([label, value]) => <article className="metric-card" key={label}><div className="metric-top">{label}</div><strong className="metric-value">{value ?? '—'}</strong></article>)}
      </section>
    </> : null}
    {error ? <p role="alert" className="operation-error">{error}</p> : null}
    {loading ? <section className="panel users-message" role="status">Đang tải chuyến xe…</section> : !error || trips.length ?
      <WeeklyTripCalendar onArrangeTrip={arrangeTrip} onBusy={setBusy} write={write}
        onUpdated={() => setAttempt(value => value + 1)}
        request={request} trips={trips} week={week} setWeek={setWeek} busy={busy} error={error} onToggle={toggle} /> : null}
    {form ? <Modal title={tripPreset ? 'Bố trí chuyến xe' : 'Tạo chuyến'} busy={busy} onClose={close}>
      {catalogLoading ? <p role="status">Đang tải…</p> : catalogError ? <>
        <p role="alert" className="operation-error">{catalogError}</p><button className="secondary-button" onClick={() => setCatalogAttempt(value => value + 1)}>Thử lại</button>
      </> : !routes.length ? <p>Chưa có tuyến xe.</p> : <TripCreateForm initialValues={tripPreset ?? undefined} routes={routes} vehicles={vehicles} staff={staff} write={write} onBusy={setBusy} onClose={close}
        onCreated={created => { setForm(null); setTripPreset(null); if (created.firstDate) setWeek(startOfWeek(created.firstDate)); setNotice(created.createdCount ? `Đã tạo ${created.createdCount} chuyến` : 'Đã lưu lịch lặp'); setAttempt(value => value + 1) }} />}
    </Modal> : null}
  </>
}
