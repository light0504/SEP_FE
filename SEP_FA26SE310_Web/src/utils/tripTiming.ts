import type { Semester } from '../context/SemesterContext'
import type { ApiRoute } from '../types/transport'
import { schoolPhase, schoolWeek, type AcademicPhase, type AcademicSettings, type SchoolSlot, type SlotTiming, type TripTiming } from './academicCalendar'

export interface TripClock { departureTime: string; arrivalTime: string }

export function calendarSlot(settings: AcademicSettings | null, phase: AcademicPhase, slot: number): SchoolSlot | undefined {
  return (phase === 'FIRST_12_WEEKS' ? settings?.firstTwelveWeeks : settings?.pairedSlots)?.find(item => item.slot === slot)
}

function minutes(value: string | null | undefined): number | null {
  if (!value || !/^\d{2}:\d{2}(:\d{2})?$/.test(value)) return null
  const hour = Number(value.slice(0, 2)), minute = Number(value.slice(3, 5))
  return hour < 24 && minute < 60 ? hour * 60 + minute : null
}

const clock = (value: number) => String(Math.floor(value / 60)).padStart(2, '0') + ':' + String(value % 60).padStart(2, '0')

export function defaultTripClock(settings: AcademicSettings | null, route: ApiRoute | undefined, phase: AcademicPhase, slot: number): TripClock | null {
  const configured = calendarSlot(settings, phase, slot)
  if (!configured || !route || route.stops.length < 2) return null
  if (configured.departureTime != null || configured.arrivalTime != null) return {
    departureTime: configured.departureTime?.slice(0, 5) ?? '', arrivalTime: configured.arrivalTime?.slice(0, 5) ?? '',
  }
  const start = minutes(configured.startsAt)
  const duration = route.stops.at(-1)?.offsetMinutes ?? 60
  const buffer = settings?.arrivalBufferMinutes ?? 15
  if (start === null || !Number.isInteger(duration) || duration <= 0 || !Number.isInteger(buffer) || buffer < 0) return null
  const arrival = start - buffer, departure = arrival - duration
  if (departure < 0) return null
  return { departureTime: clock(departure), arrivalTime: clock(arrival) }
}

export interface LocalTripTimingInput {
  semester: Semester | null; settings: AcademicSettings | null; route: ApiRoute | undefined
  slot: number; dates: string[]; slotTimings: SlotTiming[]; recurring: boolean; now?: number; validateDeparture?: boolean
}

export function calculateTripTimings(input: LocalTripTimingInput): { timings: TripTiming[]; error: string } {
  const { semester, settings, route, slot, recurring, slotTimings } = input
  if (!semester || !settings || !route || !slot || !input.dates.length) return { timings: [], error: '' }
  const fail = (error: string) => ({ timings: [], error })
  if (settings.semesterId !== null && settings.semesterId !== semester.semesterId) return fail('Cấu hình học kỳ không khớp.')
  if (route.stops.length < 2) return fail('Tuyến phải có ít nhất hai điểm dừng.')
  const calendar = { ...semester, calendarPeriods: settings.calendarPeriods }
  const timings: TripTiming[] = []
  for (const date of [...new Set(input.dates)].sort()) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date + 'T00:00:00Z'))
      || new Date(date + 'T00:00:00Z').toISOString().slice(0, 10) !== date) return fail('Ngày chạy không hợp lệ.')
    const phase = schoolPhase(calendar, date)
    if (!phase) return fail('Ngày chạy phải nằm trong lịch học kỳ.')
    const configured = calendarSlot(settings, phase, slot)
    if (!configured) return fail('Slot không có trong ngày đã chọn.')
    const value = slotTimings.find(item => item.phase === phase) ?? defaultTripClock(settings, route, phase, slot)
    const departure = minutes(value?.departureTime), arrival = minutes(value?.arrivalTime), start = minutes(configured.startsAt)
    if (departure === null || arrival === null) return fail('Điền đủ thời gian xuất phát và thời gian đến trong ngày.')
    if (start === null || departure >= arrival || arrival > start) return fail('Thời gian xuất phát phải trước thời gian đến. Thời gian đến không muộn hơn giờ bắt đầu slot.')
    const departureAt = date + 'T' + clock(departure) + ':00'
    if (Date.parse(departureAt + '+07:00') <= (input.now ?? Date.now())) {
      if (recurring) continue
      if (input.validateDeparture !== false) return fail('Giờ xuất phát đã qua. Chọn ngày khác.')
    }
    timings.push({ date, week: schoolWeek(semester, date), phase, slot, slotLabel: configured.label,
      classStartsAt: date + 'T' + clock(start) + ':00', classEndsAt: date + 'T' + configured.endsAt.slice(0, 5) + ':00',
      departureAt, arrivalAt: date + 'T' + clock(arrival) + ':00', travelMinutes: arrival - departure, arrivalBufferMinutes: start - arrival })
  }
  return timings.length ? { timings, error: '' } : fail('Không có ngày chạy tương lai phù hợp.')
}
