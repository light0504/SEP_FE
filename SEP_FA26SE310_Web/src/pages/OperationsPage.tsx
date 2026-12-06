import { useEffect, useState } from 'react'
import type { Page } from '../types'
import type { AdminGet, AdminWrite } from '../services/apiClient'
import type { ApiRoute, ApiTrip, StopInfo, Vehicle, StaffMember, TripCreatePreset } from '../types/transport'
import Modal from '../components/Modal'
import TripCreateForm from '../components/TripCreateForm'
import WeeklyTripCalendar from '../components/WeeklyTripCalendar'
import { startOfWeek, todayVN } from '../utils/calendar'
import TransportDirectory from '../components/TransportDirectory'
import '../styles/operations.css'
import { useSemester } from '../context/SemesterContext'

type FormKind = 'trip' | null
const message = (error: unknown) => error instanceof Error ? error.message : 'Không thể xử lý yêu cầu.'

export default function OperationsPage({ page, request, write }: { page: Exclude<Page, 'users' | 'vehicles' | 'incident-reports' | 'statistics' | 'semesters'>; request: AdminGet; write: AdminWrite }) {
  const {semester}=useSemester()
  const [routes, setRoutes] = useState<ApiRoute[]>([])
  const [stops, setStops] = useState<StopInfo[]>([])
  const [trips, setTrips] = useState<ApiTrip[]>([])
  const [vehicles, setVehicles] = useState<Vehicle[]>([])
  const [staff, setStaff] = useState<StaffMember[]>([])
  const [week, setWeek] = useState(() => startOfWeek(semester && (todayVN()<semester.startDate||todayVN()>semester.endDate)?semester.startDate:todayVN()))
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const [form, setForm] = useState<FormKind>(null)
  const [tripPreset, setTripPreset] = useState<TripCreatePreset | null>(null)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true); setError('')
    Promise.all([request<ApiRoute[]>('/admin/routes', controller.signal), request<StopInfo[]>('/admin/stops', controller.signal), request<ApiTrip[]>('/admin/trips', controller.signal), request<Vehicle[]>('/admin/vehicles', controller.signal), request<StaffMember[]>('/admin/staff', controller.signal)])
      .then(([routeData, stopData, tripData, vehicleData, staffData]) => {
        if (controller.signal.aborted) return
        setRoutes(routeData); setStops(stopData); setTrips(tripData); setVehicles(vehicleData); setStaff(staffData)
      }).catch(reason => {
        if (controller.signal.aborted) return
        setError(message(reason)); setRoutes([]); setStops([]); setTrips([]); setVehicles([]); setStaff([])
      }).finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [request, attempt, page])

  useEffect(() => {
    const updated = () => setAttempt(value => value + 1)
    window.addEventListener('fbus:cancellation-reviewed', updated)
    window.addEventListener('fbus:schedule-updated', updated)
    return () => { window.removeEventListener('fbus:cancellation-reviewed', updated); window.removeEventListener('fbus:schedule-updated', updated) }
  }, [])

  const open = (kind: FormKind) => {
    setNotice(''); setTripPreset(null); setForm(kind)
  }
  const close = () => { if (!busy) { setForm(null); setTripPreset(null) } }
  const arrangeTrip = (preset: TripCreatePreset) => {
    if (busy || loading) return
    if (!routes.some(route => route.routeId === preset.routeId)) { setError('Không tìm thấy tuyến xe. Vui lòng tải lại.'); return }
    setTripPreset(preset); setNotice(''); setForm('trip')
  }
  async function toggle(trip: ApiTrip) {
    if (busy) return
    setBusy(true); setNotice(''); setError('')
    try {
      const updated = await write<ApiTrip>('PUT', `/admin/trips/${trip.tripId}/status`, { status: trip.status === 'PAUSED' ? 'SCHEDULED' : 'PAUSED' })
      setTrips(current => current.map(item => item.tripId === trip.tripId ? updated : item))
    } catch (reason) { setError(message(reason)) }
    finally { setBusy(false) }
  }
  if(page==='routes')return <TransportDirectory routes={routes} stops={stops} request={request} write={write} loading={loading} error={error} onReload={()=>setAttempt(value=>value+1)}/>

  return <>
    <div className="operation-toolbar">
      <button className="secondary-button" disabled={loading || busy} onClick={() => setAttempt(value => value + 1)}>Tải lại</button>
      <div>
        <button className="primary-button" disabled={loading || routes.length === 0 || Boolean(error)} onClick={() => open('trip')}>Tạo chuyến</button>
      </div>
    </div>
    {notice ? <p role="status" className="operation-notice">{notice}</p> : null}
    {error ? <p role="alert" className="operation-error">{error}</p> : null}
    {loading ? <section className="panel users-message" role="status">Đang tải…</section> : !error || trips.length || stops.length ? <>
      {page === 'overview' ? <section className="metric-grid">
        {[['Tuyến xe', routes.length], ['Chuyến xe', trips.length], ['Điểm dừng', stops.length], ['Chỗ đang giữ', trips.reduce((sum, trip) => sum + trip.booked, 0)]].map(([label, value]) => <article className="metric-card" key={label}><div className="metric-top">{label}</div><strong className="metric-value">{value}</strong></article>)}
      </section> : null}
      <WeeklyTripCalendar onArrangeTrip={arrangeTrip} onBusy={setBusy} write={write} onUpdated={updated=>setTrips(current=>current.map(trip=>trip.tripId===updated.tripId?updated:trip))} request={request} trips={trips} week={week} setWeek={setWeek} busy={busy} error={error} onToggle={trip => { void toggle(trip) }} />
    </> : null}

    {form ? <Modal title={tripPreset ? 'Bố trí chuyến xe' : 'Tạo chuyến'} busy={busy} onClose={close}>
      <TripCreateForm initialValues={tripPreset ?? undefined} routes={routes} vehicles={vehicles} staff={staff} write={write} onBusy={setBusy} onClose={close} onCreated={created => { setForm(null); setTripPreset(null); if (created[0]) setWeek(startOfWeek(created[0].date)); setNotice(created.length ? `Đã tạo ${created.length} chuyến` : 'Đã lưu lịch lặp'); setAttempt(value => value + 1) }} />
    </Modal> : null}
  </>
}