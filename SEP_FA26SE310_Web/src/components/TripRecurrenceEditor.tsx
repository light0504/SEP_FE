import { useId } from 'react'
import type { TripRecurrence } from '../utils/tripRecurrence'
import { todayVN } from '../utils/calendar'
import '../styles/tripRecurrence.css'
export default function TripRecurrenceEditor({ value, onChange }: { value: TripRecurrence; onChange: (value: TripRecurrence) => void }) {
  const endName = useId()
  const patch = (next: Partial<TripRecurrence>) => onChange({ ...value, ...next })
  return <div className="recurrence-editor">
    <label>Ngày bắt đầu<input required type="date" min={todayVN()} max="9998-12-31" value={value.startDate} onChange={event => patch({ startDate: event.target.value })} /></label>
    <div className="recurrence-interval"><label>Lặp lại mỗi<input aria-label="Số tuần giữa các lần lặp" required type="number" min={1} max={52} value={value.intervalWeeks || ''} onChange={event => patch({ intervalWeeks: Number(event.target.value) })} /></label><span>tuần</span></div>
    <p className="recurrence-label">Lặp lại vào</p>
    <div className="recurrence-weekdays" role="group" aria-label="Thứ lặp lại">{[7, 1, 2, 3, 4, 5, 6].map(day => <button type="button" key={day} aria-label={day === 7 ? 'Chủ nhật' : 'Thứ ' + (day + 1)} aria-pressed={value.weekdays.includes(day)} onClick={() => patch({ weekdays: value.weekdays.includes(day) ? value.weekdays.filter(item => item !== day) : [...value.weekdays, day].sort() })}>{day === 7 ? 'CN' : 'T' + (day + 1)}</button>)}</div>
    <p className="recurrence-label">Kết thúc</p>
    <div className="recurrence-end">
      <label className="recurrence-radio"><input type="radio" name={endName} checked={value.endType === 'NEVER'} onChange={() => patch({ endType: 'NEVER' })} />Không bao giờ</label>
      <div className="recurrence-end-row"><label className="recurrence-radio"><input type="radio" name={endName} checked={value.endType === 'UNTIL'} onChange={() => patch({ endType: 'UNTIL' })} />Vào ngày</label><input aria-label="Ngày kết thúc lặp" type="date" min={value.startDate || todayVN()} max="9998-12-31" required={value.endType === 'UNTIL'} disabled={value.endType !== 'UNTIL'} value={value.untilDate} onChange={event => patch({ untilDate: event.target.value })} /></div>
      <div className="recurrence-end-row"><label className="recurrence-radio"><input type="radio" name={endName} checked={value.endType === 'COUNT'} onChange={() => patch({ endType: 'COUNT' })} />Sau</label><input aria-label="Số lần xuất hiện" type="number" min={1} max={1000} required={value.endType === 'COUNT'} disabled={value.endType !== 'COUNT'} value={value.occurrences || ''} onChange={event => patch({ occurrences: Number(event.target.value) })} /><span>lần xuất hiện</span></div>
    </div>
  </div>
}
