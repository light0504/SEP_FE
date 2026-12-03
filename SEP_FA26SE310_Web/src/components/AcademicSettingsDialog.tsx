import { useEffect, useState, type FormEvent } from 'react'
import type { AdminGet, AdminWrite } from '../services/apiClient'
import { useSemester } from '../context/SemesterContext'
import {phaseLabel, type AcademicPhase, type AcademicSettings, type SchoolSlot} from '../utils/academicCalendar'
import {addDays} from '../utils/calendar'
import Modal from './Modal'
import TripNotice from './TripNotice'
import '../styles/academicCalendar.css'

export default function AcademicSettingsDialog({ request, write, onClose }: { request: AdminGet; write: AdminWrite; onClose: () => void }) {
  const { semesters, selectedId, reload } = useSemester()
  const [semesterId, setSemesterId] = useState(selectedId)
  const [settings, setSettings] = useState<AcademicSettings | null>(null)
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const semester=semesters.find(s=>String(s.semesterId)===semesterId)
  useEffect(() => {
    setSettings(null)
    if (!semesterId) {setLoading(false);return}
    const controller = new AbortController()
    setLoading(true)
    request<AcademicSettings>('/admin/academic-calendar?semesterId=' + semesterId, controller.signal)
      .then(value => { if (!controller.signal.aborted) setSettings(value) })
      .catch(reason => { if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : 'Không tải được lịch.') })
      .finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [semesterId, request])
  const update = (key: 'firstTwelveWeeks' | 'pairedSlots', slot: number, field: keyof SchoolSlot, value: string) => {
    setSettings(old => old && ({ ...old, [key]: old[key].map(item => item.slot === slot ? { ...item, [field]: value } : item) }))
  }
  const changePeriod=(phase:AcademicPhase,field:'startDate'|'endDate',value:string)=>setSettings(old=>old&&({...old,calendarPeriods:old.calendarPeriods.map(p=>p.phase===phase?{...p,[field]:value}:p)}))
  const togglePeriod=(phase:AcademicPhase)=>{
    if(!semester||!settings)return
    const active=settings.calendarPeriods.some(p=>p.phase===phase)
    if(active){setSettings({...settings,calendarPeriods:settings.calendarPeriods.filter(p=>p.phase!==phase).map(p=>({...p,startDate:semester.startDate,endDate:semester.endDate}))});return}
    const days=Math.round((Date.parse(semester.endDate+'T00:00:00Z')-Date.parse(semester.startDate+'T00:00:00Z'))/86400000)+1
    if(days<2){setError('Học kỳ cần ít nhất 2 ngày để áp dụng hai loại lịch.');return}
    const split=addDays(semester.startDate,Math.min(84,days-1))
    setSettings({...settings,calendarPeriods:[{phase:'FIRST_12_WEEKS',startDate:semester.startDate,endDate:addDays(split,-1)},{phase:'PAIRED_SLOTS',startDate:split,endDate:semester.endDate}]})
  }
  async function save(event: FormEvent) {
    event.preventDefault()
    if (!settings || !semester || saving) return
    const periods=[...settings.calendarPeriods].sort((a,b)=>a.startDate.localeCompare(b.startDate))
    if(!periods.length||periods.some(p=>!p.startDate||!p.endDate||p.startDate>p.endDate||p.startDate<semester.startDate||p.endDate>semester.endDate)){setError('Thời gian áp dụng phải nằm trong học kỳ.');return}
    if(periods[0].startDate!==semester.startDate||periods[periods.length-1].endDate!==semester.endDate){setError('Thời gian áp dụng phải bao phủ học kỳ.');return}
    if(periods.some((p,i)=>i>0&&p.startDate!==addDays(periods[i-1].endDate,1))){setError('Thời gian áp dụng không được chồng lấn hoặc bỏ trống ngày.');return}
    for (const slots of [settings.firstTwelveWeeks, settings.pairedSlots]) {
      for (let index = 0; index < slots.length; index++) {
        const s = slots[index], start = s.startsAt.slice(0, 5), end = s.endsAt.slice(0, 5)
        const departure = s.departureTime?.slice(0, 5), arrival = s.arrivalTime?.slice(0, 5)
        if (!start || !end || start >= end) { setError('Giờ bắt đầu slot phải trước giờ kết thúc.'); return }
        if (index > 0 && start < slots[index - 1].endsAt.slice(0, 5)) { setError('Các slot học không được chồng giờ.'); return }
        if (!!departure !== !!arrival) { setError('Điền đủ thời gian xuất phát và thời gian đến.'); return }
        if (departure && arrival && (departure >= arrival || arrival > start)) { setError('Thời gian xuất phát phải trước thời gian đến. Thời gian đến không muộn hơn giờ bắt đầu slot.'); return }
      }
    }
    setSaving(true)
    const rows = (slots: SchoolSlot[]) => slots.map(s => ({ slot: s.slot, startsAt: s.startsAt, endsAt: s.endsAt, departureTime: s.departureTime || null, arrivalTime: s.arrivalTime || null }))
    try {
      await write('PUT', '/admin/academic-calendar', { semesterId: Number(semesterId), firstTwelveWeeks: rows(settings.firstTwelveWeeks), pairedSlots: rows(settings.pairedSlots), calendarPeriods:periods })
      reload()
      window.dispatchEvent(new Event('fbus:schedule-updated'))
      onClose()
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Không lưu được lịch.') }
    finally { setSaving(false) }
  }
  return <Modal title="Thiết lập lịch" size="wide" busy={saving} onClose={onClose}>
    <form className="academic-settings" noValidate onSubmit={save}>
      <fieldset className="operation-fields" disabled={saving}>
        <label>Học kỳ<select value={semesterId} onChange={event => setSemesterId(event.target.value)}><option value="">Chọn học kỳ</option>{semesters.map(s => <option key={s.semesterId} value={s.semesterId}>{s.name}</option>)}</select></label>
        {loading && <p role="status">Đang tải…</p>}
        {settings && (['firstTwelveWeeks', 'pairedSlots'] as const).map(key => {
          const phase:AcademicPhase=key==='firstTwelveWeeks'?'FIRST_12_WEEKS':'PAIRED_SLOTS'
          const period=settings.calendarPeriods.find(p=>p.phase===phase)
          return <section key={key}>
          <div className="calendar-period-heading"><h3>{phaseLabel(phase)}</h3><label><input type="checkbox" aria-label={'Áp dụng '+phaseLabel(phase)} checked={!!period} disabled={!!period&&settings.calendarPeriods.length===1} onChange={()=>togglePeriod(phase)}/>Áp dụng</label></div>
          {period&&<div className="form-row calendar-period-dates"><label>Từ ngày<input type="date" aria-label={phaseLabel(phase)+' · Từ ngày'} min={semester?.startDate} max={semester?.endDate} value={period.startDate} onChange={event=>changePeriod(phase,'startDate',event.target.value)}/></label><label>Đến ngày<input type="date" aria-label={phaseLabel(phase)+' · Đến ngày'} min={semester?.startDate} max={semester?.endDate} value={period.endDate} onChange={event=>changePeriod(phase,'endDate',event.target.value)}/></label></div>}
          {period&&<div className="table-scroll"><table><thead><tr><th>Slot</th><th>Bắt đầu slot</th><th>Kết thúc slot</th><th>Thời gian xuất phát</th><th>Thời gian đến</th></tr></thead><tbody>
            {settings[key].map(s => <tr key={s.slot}><th scope="row">{s.label}</th>{(['startsAt', 'endsAt', 'departureTime', 'arrivalTime'] as const).map((field, index) => <td key={field}><input type="time" aria-label={s.label + ' · ' + ['Bắt đầu slot', 'Kết thúc slot', 'Thời gian xuất phát', 'Thời gian đến'][index]} value={s[field]?.slice(0, 5) || ''} onChange={event => update(key, s.slot, field, event.target.value)} /></td>)}</tr>)}
          </tbody></table></div>}
        </section>})}
      </fieldset>
      <div className="modal-actions"><button type="button" className="secondary-button" disabled={saving} onClick={onClose}>Hủy</button><button className="primary-button" disabled={saving || loading || !settings}>{saving ? 'Đang lưu…' : 'Lưu'}</button></div>
      {error && <TripNotice message={error} onClose={() => setError('')} />}
    </form>
  </Modal>
}
