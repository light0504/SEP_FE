import { useState, type FormEvent } from 'react'
import type { AdminWrite } from '../services/apiClient'
import type { ApiTrip } from '../types/transport'
import { priorityLabels } from '../types/bookingPriority'
import BookingOpeningFields, { openingDraft, parseOpening, type OpeningDraft } from './BookingOpeningFields'
import TripNotice from './TripNotice'

const timestamp = (value: string) => {
  const [date, time] = value.split('T')
  return time.slice(0, 5) + ' ' + date.split('-').reverse().join('/')
}

export default function TripBookingOpeningEditor({ trip, write, onUpdated, onBusy, disabled = false }: {
  trip: ApiTrip
  write: AdminWrite
  onUpdated: (trip: ApiTrip) => void
  onBusy?: (busy: boolean) => void
  disabled?: boolean
}) {
  const [editing, setEditing] = useState(false)
  const [value, setValue] = useState<OpeningDraft | null>(null)
  const [changed, setChanged] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const legacy = trip.bookingOpening && !trip.bookingOpeningLead

  async function save(event: FormEvent) {
    event.preventDefault()
    if (busy || disabled) return
    if (!changed) { setEditing(false); return }
    const { lead, error: invalid } = parseOpening(value)
    if (invalid) { setError(invalid); return }
    setBusy(true)
    onBusy?.(true)
    try {
      const updated = await write<ApiTrip>('PUT', '/admin/trips/' + trip.tripId + '/booking-opening', { bookingOpeningLead: lead })
      onUpdated(updated)
      setEditing(false)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Không thể lưu giờ mở.')
    } finally { setBusy(false); onBusy?.(false) }
  }

  return <div className="trip-booking-opening">
    <h4>Giờ mở đặt chỗ</h4>
    {(!editing || legacy) && (trip.bookingOpening ? <dl className="vehicle-summary">{([
      ['STAFF', trip.bookingOpening.staffOpensAt], ['STUDENT', trip.bookingOpening.priorityStudentOpensAt], ['REGULAR', trip.bookingOpening.regularOpensAt],
    ] as const).map(([key, time]) => <div key={key}><dt>{priorityLabels[key]}</dt><dd>{timestamp(time)}</dd></div>)}</dl>
      : <p className="email-import-limit">Mở ngay cho tất cả nhóm</p>)}
    {editing ? <form onSubmit={save}>
      <BookingOpeningFields value={value} onChange={next => { setValue(next); setChanged(true) }} disabled={busy || disabled} />
      {error && <TripNotice message={error} onClose={() => setError('')} />}
      <div className="users-actions"><button type="button" className="secondary-button" disabled={busy} onClick={() => setEditing(false)}>Hủy</button><button className="primary-button" disabled={busy}>{busy ? 'Đang lưu…' : 'Lưu'}</button></div>
    </form> : trip.executionStatus === 'READY' && Date.parse(trip.date + 'T' + trip.time + '+07:00') > Date.now() &&
      <button type="button" className="secondary-button" disabled={busy || disabled} onClick={() => { setValue(trip.bookingOpening ? openingDraft(trip.bookingOpeningLead) : null); setChanged(false); setEditing(true) }}>Điều chỉnh</button>}
  </div>
}
