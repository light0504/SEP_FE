import { addDays, startOfWeek, todayVN } from './calendar'
export interface TripRecurrence { startDate: string; intervalWeeks: number; weekdays: number[]; endType: 'NEVER' | 'UNTIL' | 'WEEKS'; untilDate: string; weeks: number }
export function initialRecurrence(): TripRecurrence {
  const startDate = todayVN(), weekday = new Date(startDate + 'T00:00:00Z').getUTCDay() || 7
  return { startDate, intervalWeeks: 1, weekdays: [weekday], endType: 'WEEKS', untilDate: addDays(startDate, 28), weeks: 13 }
}
export function recurrenceDates(rule: TripRecurrence, time?: string): { dates: string[]; error: string } {
  const validDate = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value + 'T00:00:00Z')) && new Date(value + 'T00:00:00Z').toISOString().slice(0, 10) === value
  if (!validDate(rule.startDate) || rule.startDate < todayVN() || Number(rule.startDate.slice(0, 4)) > 9998) return { dates: [], error: 'Chọn ngày bắt đầu từ hôm nay và trước năm 9999.' }
  if (!Number.isInteger(rule.intervalWeeks) || rule.intervalWeeks < 1 || rule.intervalWeeks > 52) return { dates: [], error: 'Chu kỳ lặp từ 1 đến 52 tuần.' }
  if (!rule.weekdays.length) return { dates: [], error: 'Chọn ít nhất một thứ lặp lại.' }
  if (rule.endType === 'UNTIL' && (!validDate(rule.untilDate) || rule.untilDate < rule.startDate || Number(rule.untilDate.slice(0, 4)) > 9998)) return { dates: [], error: 'Ngày kết thúc phải từ ngày bắt đầu và trước năm 9999.' }
  if (rule.endType === 'WEEKS' && (!Number.isInteger(rule.weeks) || rule.weeks < 1 || rule.weeks > 1000)) return { dates: [], error: 'Số tuần từ 1 đến 1.000.' }
  if (rule.endType === 'WEEKS' && Date.parse(rule.startDate + 'T00:00:00Z') + (rule.weeks * 7 - 1) * 86400000 > Date.parse('9998-12-31T00:00:00Z')) return { dates: [], error: 'Ngày kết thúc phải trước năm 9999.' }
  const end = rule.endType === 'WEEKS' ? addDays(rule.startDate, rule.weeks * 7 - 1) : rule.endType === 'UNTIL' ? rule.untilDate : null
  if (time !== undefined && !/^\d{2}:\d{2}$/.test(time)) return { dates: [], error: 'Giờ khởi hành không hợp lệ.' }
  const anchor = Date.parse(startOfWeek(rule.startDate) + 'T00:00:00Z')
  const matches = (date: string) => rule.weekdays.includes(new Date(date + 'T00:00:00Z').getUTCDay() || 7) && Math.floor((Date.parse(startOfWeek(date) + 'T00:00:00Z') - anchor) / 604800000) % rule.intervalWeeks === 0 && (time===undefined||Date.parse(date + 'T' + time + ':00+07:00') > Date.now())
  const dates: string[] = []; const horizon = addDays(rule.startDate, 89)
  for (let date = rule.startDate; date <= horizon; date = addDays(date, 1)) {
    if (end && date > end) break
    if (matches(date)) dates.push(date)
  }
  let future = dates.length > 0
  if (!future) for (let date = rule.startDate, limit = addDays(rule.startDate, rule.intervalWeeks * 7 + 7); date <= limit; date = addDays(date, 1)) {
    if (end && date > end) break
    if (matches(date)) { future = true; break }
  }
  return { dates, error: future ? '' : 'Không có ngày chạy tương lai phù hợp với lịch lặp.' }
}
