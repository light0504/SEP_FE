import { priorityLabels, type BookingOpeningLead, type PriorityGroup } from '../types/bookingPriority'
import '../styles/bookingOpening.css'

const groups = [
  ['STAFF', 'staffMinutes'],
  ['STUDENT', 'priorityStudentMinutes'],
  ['REGULAR', 'regularMinutes'],
] as const
type Duration = { days: string; hours: string; minutes: string }
export type OpeningDraft = Record<PriorityGroup, Duration>
const maxMinutes = 365 * 24 * 60 + 23 * 60 + 59

export function openingDraft(lead?: BookingOpeningLead | null): OpeningDraft {
  function duration(totalMinutes?: number | null): Duration {
    if (totalMinutes == null) return { days: '', hours: '', minutes: '' }
    return {
      days: String(Math.floor(totalMinutes / 1440)),
      hours: String(Math.floor((totalMinutes % 1440) / 60)),
      minutes: String(totalMinutes % 60),
    }
  }
  return { STAFF: duration(lead?.staffMinutes), STUDENT: duration(lead?.priorityStudentMinutes), REGULAR: duration(lead?.regularMinutes) }
}

export function parseOpening(draft: OpeningDraft | null): { lead: BookingOpeningLead | null; error?: string } {
  if (!draft) return { lead: null }
  const lead: BookingOpeningLead = { staffMinutes: null, priorityStudentMinutes: null, regularMinutes: null }
  for (const [group, key] of groups) {
    const { days: rawDays, hours: rawHours, minutes: rawMinutes } = draft[group]
    const days = rawDays.trim(), hours = rawHours.trim(), minutes = rawMinutes.trim()
    if (!days && !hours && !minutes) continue
    if (!/^\d*$/.test(days) || !/^\d*$/.test(hours) || !/^\d*$/.test(minutes)
      || Number(days) > 365 || Number(hours) > 23 || Number(minutes) > 59) {
      return { lead: null, error: priorityLabels[group] + ' cần từ 1 phút đến 365 ngày 23 giờ 59 phút.' }
    }
    const total = Number(days) * 1440 + Number(hours) * 60 + Number(minutes)
    if (total < 1 || total > maxMinutes) {
      return { lead: null, error: priorityLabels[group] + ' cần từ 1 phút đến 365 ngày 23 giờ 59 phút.' }
    }
    lead[key] = total
  }
  const regular = lead.regularMinutes ?? lead.priorityStudentMinutes ?? lead.staffMinutes
  if (regular === null) return { lead: null }
  const student = lead.priorityStudentMinutes ?? regular
  if ((lead.staffMinutes ?? student) < student || student < regular) {
    return { lead: null, error: 'Nhóm ưu tiên cao không được mở muộn hơn.' }
  }
  return { lead }
}

export default function BookingOpeningFields({ value, onChange, disabled = false }: {
  value: OpeningDraft | null
  onChange: (value: OpeningDraft | null) => void
  disabled?: boolean
}) {
  return <div className="booking-opening-fields">
    <label className="booking-opening-toggle"><input type="checkbox" disabled={disabled} checked={value !== null} onChange={event => onChange(event.target.checked ? openingDraft() : null)} />Mở đặt chỗ theo nhóm ưu tiên</label>
    {value && <>
      <p className="email-import-limit">Nhập thời gian mở đặt chỗ trước giờ khởi hành</p>
      {groups.map(([group]) => <fieldset key={group} className="booking-opening-duration">
        <legend>{priorityLabels[group]}</legend>
        <div className="form-row">
          <label>Ngày<input type="number" min={0} max={365} step={1} inputMode="numeric" disabled={disabled} value={value[group].days} onChange={event => onChange({ ...value, [group]: { ...value[group], days: event.target.value } })} /></label>
          <label>Giờ<input type="number" min={0} max={23} step={1} inputMode="numeric" disabled={disabled} value={value[group].hours} onChange={event => onChange({ ...value, [group]: { ...value[group], hours: event.target.value } })} /></label>
          <label>Phút<input type="number" min={0} max={59} step={1} inputMode="numeric" disabled={disabled} value={value[group].minutes} onChange={event => onChange({ ...value, [group]: { ...value[group], minutes: event.target.value } })} /></label>
        </div>
      </fieldset>)}
    </>}
  </div>
}