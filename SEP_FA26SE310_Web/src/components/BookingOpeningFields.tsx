import { priorityLabels, type BookingOpeningLead, type PriorityGroup } from '../types/bookingPriority'
import '../styles/bookingOpening.css'

const groups = [
  ['STAFF', 'staffHours'],
  ['STUDENT', 'priorityStudentHours'],
  ['REGULAR', 'regularHours'],
] as const
type Duration = { days: string; hours: string }
export type OpeningDraft = Record<PriorityGroup, Duration>

export function openingDraft(lead?: BookingOpeningLead | null): OpeningDraft {
  function duration(hours?: number | null): Duration {
    if (hours == null) return { days: '', hours: '' }
    return { days: String(Math.floor(hours / 24)), hours: String(hours % 24) }
  }
  return { STAFF: duration(lead?.staffHours), STUDENT: duration(lead?.priorityStudentHours), REGULAR: duration(lead?.regularHours) }
}

export function parseOpening(draft: OpeningDraft | null): { lead: BookingOpeningLead | null; error?: string } {
  if (!draft) return { lead: null }
  const lead: BookingOpeningLead = { staffHours: null, priorityStudentHours: null, regularHours: null }
  for (const [group, key] of groups) {
    const days = draft[group].days.trim(), hours = draft[group].hours.trim()
    if (!days && !hours) continue
    if (!/^\d*$/.test(days) || !/^\d*$/.test(hours) || Number(days) > 365 || Number(hours) > 23 || Number(days) + Number(hours) === 0) {
      return { lead: null, error: priorityLabels[group] + ' cần 1 giờ–365 ngày 23 giờ.' }
    }
    lead[key] = Number(days) * 24 + Number(hours)
  }
  const regular = lead.regularHours ?? lead.priorityStudentHours ?? lead.staffHours
  if (regular === null) return { lead: null }
  const student = lead.priorityStudentHours ?? regular
  if ((lead.staffHours ?? student) < student || student < regular) {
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
      <p className="email-import-limit">Thời gian trước giờ khởi hành</p>
      {groups.map(([group]) => <fieldset key={group} className="booking-opening-duration">
        <legend>{priorityLabels[group]}</legend>
        <div className="form-row">
          <label>Ngày<input inputMode="numeric" disabled={disabled} value={value[group].days} onChange={event => onChange({ ...value, [group]: { ...value[group], days: event.target.value } })} /></label>
          <label>Giờ<input inputMode="numeric" disabled={disabled} value={value[group].hours} onChange={event => onChange({ ...value, [group]: { ...value[group], hours: event.target.value } })} /></label>
        </div>
      </fieldset>)}
    </>}
  </div>
}
