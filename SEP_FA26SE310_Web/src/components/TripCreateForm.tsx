import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import type { AdminWrite } from '../services/apiClient'
import type { ApiRoute, StaffMember, Vehicle, TripCreatePreset } from '../types/transport'
import { todayVN } from '../utils/calendar'
import MultiDatePicker from './MultiDatePicker'
import TripRecurrenceEditor from './TripRecurrenceEditor'
import { initialRecurrence, recurrenceDates } from '../utils/tripRecurrence'
import { dateLabel } from '../utils/calendar'
import BookingOpeningFields, { parseOpening, type OpeningDraft } from './BookingOpeningFields'
import TripNotice from './TripNotice'
import { useSemester } from '../context/SemesterContext'
import { schoolPhase, phaseLabel, slotOptions, type AcademicPhase, type AcademicSettings, type SlotTiming } from '../utils/academicCalendar'
import { calculateTripTimings, defaultTripClock } from '../utils/tripTiming'
import '../styles/academicCalendar.css'

export default function TripCreateForm({ routes, vehicles, staff, write, onBusy, onCreated, onClose, initialValues }: {
  initialValues?: TripCreatePreset;
  routes: ApiRoute[]; vehicles: Vehicle[]; staff: StaffMember[]; write: AdminWrite; onBusy: (value: boolean) => void; onCreated: (result: {createdCount:number;firstDate?:string}) => void; onClose: () => void;
}) {
  const {semester,request}=useSemester()
  const initialDate=initialValues?.date ?? (semester && todayVN()<semester.startDate?semester.startDate:todayVN())
  const available = vehicles.filter(vehicle => vehicle.status === 'ACTIVE')
  const [routeId, setRouteId] = useState(initialValues ? String(initialValues.routeId) : routes[0] ? String(routes[0].routeId) : '')
  const [vehicleId, setVehicleId] = useState('')
  const [details, setDetails] = useState({ vehicle: '', capacity: '45', driver: '' })
  const driversList = useId()
  const [dates, setDates] = useState<string[]>([initialDate])
  const [dateMode, setDateMode] = useState<'dates' | 'recurring'>('dates')
  const [recurrence, setRecurrence] = useState(()=>({...initialRecurrence(),startDate:initialDate}))
  const recurrenceRequest = useRef<{ signature: string; key: string } | null>(null)
  const initialTripSelected = useRef(Boolean(initialValues))
  const [slot, setSlot] = useState(String(initialValues?.slot ?? 1))
  const [settings, setSettings] = useState<AcademicSettings | null>(null)
  const [timeDrafts, setTimeDrafts] = useState<Record<string, {departureTime:string;arrivalTime:string}>>({})
  const [opening,setOpening]=useState<OpeningDraft | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const vehicle = available.find(item => String(item.vehicleId) === vehicleId)
  const staffLabel = (person: StaffMember) => `${person.fullName} (${person.email})`
  const findPerson = (value: string, role: StaffMember['role'], defaultId?: number | null) => {
    const text = value.trim().toLowerCase()
    const exact = staff.find(person => person.role === role && staffLabel(person).toLowerCase() === text)
    if (exact) return exact
    const matches = staff.filter(person => person.role === role && person.fullName.trim().toLowerCase() === text)
    return matches.find(person => person.userId === defaultId) || (matches.length === 1 ? matches[0] : undefined)
  }
  const selectVehicle = (id: string) => {
    setVehicleId(id)
    const selected = available.find(item => String(item.vehicleId) === id)
    if (selected) setDetails({ vehicle: selected.licensePlate, capacity: String(selected.capacity), driver: selected.driverName })
  }
  const rawRepeat=recurrenceDates(recurrence)
  const repeatDates=rawRepeat.dates.filter(date=>!semester||(date>=semester.startDate&&date<=semester.endDate))
  const repeat={...rawRepeat,dates:repeatDates,error:rawRepeat.error||(!repeatDates.length?'Không có ngày chạy trong học kỳ.':'')}
  const previewDates=dateMode==='dates'?dates:repeat.dates
  const relevant=previewDates.length?previewDates:[initialDate]
  const calendar=semester&&settings?{...semester,calendarPeriods:settings.calendarPeriods}:semester
  const selectedRoute=routes.find(route=>route.routeId===Number(routeId))
  const commonCount=Math.min(...relevant.map(date=>slotOptions(calendar,date).length))
  const firstOptions=slotOptions(calendar,relevant[0])
  const mixed=relevant.some(date=>slotOptions(calendar,date)[0]?.label!==firstOptions[0]?.label)
  const options=firstOptions.slice(0,commonCount).map(s=>({...s,label:mixed?'Khung xe '+s.slot:s.label}))
  const phases=[...new Set(relevant.map(date=>schoolPhase(calendar,date)).filter((phase):phase is AcademicPhase=>phase!==null))]
  const timeKey=(phase:AcademicPhase)=>`${semester?.semesterId}:${phase}:${slot}`
  const phaseTimes=(phase:AcademicPhase)=>timeDrafts[timeKey(phase)]??defaultTripClock(settings,selectedRoute,phase,Number(slot))
  const slotTimings:SlotTiming[]=phases.flatMap(phase=>{const value=phaseTimes(phase);return value?[{phase,...value}]:[]})
  const timingInput={semester,settings,route:selectedRoute,slot:Number(slot),dates:previewDates,slotTimings,recurring:dateMode==='recurring'}
  const localPreview=calculateTripTimings({...timingInput,validateDeparture:false})
  const slotTimingError = slot && selectedRoute && settings && (localPreview.error.startsWith('Điền đủ thời gian xuất phát') || localPreview.error.startsWith('Thời gian xuất phát phải trước thời gian đến')) ? localPreview.error : ''
  const timings=localPreview.timings
  const previewReady=timings.length>0&&!localPreview.error
  useEffect(()=>{
    setSettings(null)
    if(!semester)return
    const controller=new AbortController()
    request<AcademicSettings>('/admin/academic-calendar?semesterId='+semester.semesterId,controller.signal).then(value=>{if(!controller.signal.aborted)setSettings(value)}).catch(reason=>{if(!controller.signal.aborted)setError(reason instanceof Error?reason.message:'Không tải được lịch.')})
    return()=>controller.abort()
  },[semester?.semesterId,request])
  useEffect(()=>{
    if(initialTripSelected.current||!semester||!settings||!selectedRoute||selectedRoute.stops.length<2)return
    initialTripSelected.current=true
    const firstDate=todayVN()>semester.startDate?todayVN():semester.startDate
    const firstTimestamp=Date.parse(firstDate+'T00:00:00Z')
    const lastTimestamp=Date.parse(semester.endDate+'T00:00:00Z')
    for(let timestamp=firstTimestamp;timestamp<=lastTimestamp;timestamp+=86400000){
      const date=new Date(timestamp).toISOString().slice(0,10)
      const phase=schoolPhase({...semester,calendarPeriods:settings.calendarPeriods},date)
      if(!phase)continue
      for(const option of slotOptions({...semester,calendarPeriods:settings.calendarPeriods},date)){
        const key=`${semester.semesterId}:${phase}:${option.slot}`
        const clock=timeDrafts[key]??defaultTripClock(settings,selectedRoute,phase,option.slot)
        if(!clock)continue
        const result=calculateTripTimings({semester,settings,route:selectedRoute,slot:option.slot,dates:[date],slotTimings:[{phase,...clock}],recurring:false,now:Date.now()})
        if(!result.error&&result.timings.length){
          setDates([date])
          setSlot(String(option.slot))
          setRecurrence(old=>({...old,startDate:date}))
          return
        }
      }
    }
  },[semester,settings,selectedRoute,timeDrafts])
  useEffect(()=>{if(slot&&!options.some(s=>String(s.slot)===slot))setSlot('')},[slot,commonCount])
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving) return
    const currentPreview=calculateTripTimings(timingInput)
    if(!currentPreview.timings.length||currentPreview.error||slotTimings.length!==phases.length){setError(currentPreview.error||'Chọn ngày và giờ xe hợp lệ.');return}
    if(dateMode === 'dates' ? !dates.length : !!repeat.error)return
    if(!semester){setError('Chọn học kỳ.');return}
    const selectedDates=dateMode==='dates'?dates:[recurrence.startDate]
    if(selectedDates.some(date=>date<semester.startDate||date>semester.endDate)){setError('Ngày chạy phải trong '+semester.name+'.');return}
    const { lead, error: invalid } = parseOpening(opening)
    if (invalid) { setError(invalid); return }
    setSaving(true); onBusy(true); setError('')
    try {
      const driver = findPerson(details.driver, 'DRIVER', vehicle?.driverId)
      const payload = {
        semesterId: semester.semesterId, bookingOpeningLead: lead, routeId: Number(routeId), vehicleId: vehicle?.vehicleId ?? null, slot: Number(slot), slotTimings,
        vehicle: details.vehicle.trim(), capacity: Number(details.capacity),
        driver: driver?.fullName || details.driver.trim(), driverId: driver?.userId ?? null,
      }
      if (dateMode === 'dates') onCreated(await write<{createdCount:number;firstDate?:string}>('POST', '/admin/trips/batch?compact=true', { ...payload, dates }))
      else {
        const rule = { ...payload, startDate: recurrence.startDate, intervalWeeks: recurrence.intervalWeeks, weekdays: [...recurrence.weekdays].sort(), endType: recurrence.endType, untilDate: recurrence.endType === 'UNTIL' ? recurrence.untilDate : null, weeks: recurrence.endType === 'WEEKS' ? recurrence.weeks : null }
        const signature = JSON.stringify(rule)
        if (recurrenceRequest.current?.signature !== signature) recurrenceRequest.current = { signature, key: 'recurrence-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2) }
        const created = await write<{createdCount:number;firstDate?:string}>('POST', '/admin/trips/recurring?compact=true', { ...rule, idempotencyKey: recurrenceRequest.current.key })
        onCreated(created)
      }
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Không thể tạo chuyến.') }
    finally { setSaving(false); onBusy(false) }
  }
  return <form onSubmit={submit}>
    {initialValues && <section className="trip-wishlist-context" aria-label="Nhu cầu wishlist">
      <strong>{initialValues.wishlist.total} yêu cầu</strong>
      <ul>{initialValues.wishlist.legs.map((leg, index) => <li key={index}><span>{leg.boardingStop} → {leg.alightingStop}</span><span>{leg.requests} yêu cầu</span></li>)}</ul>
    </section>}
    <fieldset disabled={saving} className="operation-fields">
      <label>Tuyến xe<select required value={routeId} onChange={event => setRouteId(event.target.value)}><option value="">Chọn tuyến</option>{routes.map(route => <option key={route.routeId} value={route.routeId}>{route.name}{route.status&&route.status!=='ACTIVE'?' · '+(route.status==='PAUSED'?'Tạm dừng':'Xóa')+(route.effectiveFrom?' từ '+dateLabel(route.effectiveFrom):''):''}</option>)}</select></label>
      <label>Xe có sẵn<select value={vehicleId} onChange={event => selectVehicle(event.target.value)}><option value="">Nhập thủ công</option>{available.map(item => <option key={item.vehicleId} value={item.vehicleId}>{item.licensePlate} · {item.capacity} ghế</option>)}</select></label>
      <div className="form-row"><label>Biển số<input required maxLength={30} value={details.vehicle} onChange={event => {
        const plate = event.target.value
        setDetails({ ...details, vehicle: plate })
        if (vehicle && plate.replace(/\s+/g, '').toUpperCase() !== vehicle.licensePlate) setVehicleId('')
      }} /></label><label>Số ghế<input type="number" required min={1} max={100} value={details.capacity} onChange={event => setDetails({ ...details, capacity: event.target.value })} /></label></div>
      <label>Tài xế<input required list={driversList} maxLength={420} autoComplete="off" value={details.driver} onChange={event => setDetails({ ...details, driver: event.target.value })} /></label>
      <datalist id={driversList}>{staff.filter(person => person.role === 'DRIVER').map(person => <option key={person.userId} value={staffLabel(person)} />)}</datalist>
      <label>Slot<select required value={slot} onChange={event => setSlot(event.target.value)}><option value="">Chọn slot</option>{options.map(item => <option key={item.slot} value={item.slot}>{item.label}</option>)}</select></label>
      {slotTimingError && <p className="slot-time-error" role="alert">{slotTimingError}</p>}
      {slot && phases.map(phase=><section className="slot-time-fields" key={phase}>
        {phases.length>1&&<h3 className="field-heading">{phaseLabel(phase)}</h3>}
        <div className="form-row">{(['departureTime','arrivalTime'] as const).map((field,index)=><label key={field}>{index===0?'Thời gian xuất phát':'Thời gian đến'}<input type="time" value={phaseTimes(phase)?.[field]??''} onChange={event=>setTimeDrafts(old=>({...old,[timeKey(phase)]:{...(old[timeKey(phase)]??phaseTimes(phase)??{departureTime:'',arrivalTime:''}),[field]:event.target.value}}))} /></label>)}</div>
      </section>)}
      <div className="trip-date-mode" role="group" aria-label="Cách chọn ngày chạy"><button type="button" aria-pressed={dateMode === 'dates'} onClick={() => setDateMode('dates')}>Ngày cụ thể</button><button type="button" aria-pressed={dateMode === 'recurring'} onClick={() => setDateMode('recurring')}>Lặp lại tùy chỉnh</button></div>
      {dateMode === 'dates' ? <><h3 className="field-heading">Ngày chạy · tối đa 90 ngày</h3><MultiDatePicker value={dates} onChange={setDates} minDate={semester?.startDate} maxDate={semester?.endDate} /></> : <>
        <TripRecurrenceEditor value={recurrence} onChange={setRecurrence} />
        {repeat.error&&<p className="operation-error" role="alert">{repeat.error}</p>}
      </>}
      {timings.length>0&&<div className="table-scroll trip-timing-preview"><table><thead><tr><th>Ngày</th><th>Khung học</th><th>Thời gian xuất phát</th><th>Thời gian đến</th></tr></thead><tbody>{timings.map(row=><tr key={row.date}><td>{dateLabel(row.date)}</td><td>{row.slotLabel}</td><td>{row.departureAt.slice(11,16)}</td><td>{row.arrivalAt.slice(11,16)}</td></tr>)}</tbody></table></div>}
      <BookingOpeningFields value={opening} onChange={setOpening} disabled={saving} />
    </fieldset>
    {error && <TripNotice message={error} onClose={() => setError('')} />}
    <div className="modal-actions"><button type="button" className="secondary-button" disabled={saving} onClick={onClose}>Hủy</button><button type="submit" className="primary-button" disabled={saving || !previewReady || (dateMode === 'dates' ? !dates.length : !!repeat.error)}>{saving ? 'Đang tạo…' : dateMode === 'recurring' ? 'Tạo lịch lặp' : 'Tạo ' + dates.length + ' chuyến'}</button></div>
  </form>
}
