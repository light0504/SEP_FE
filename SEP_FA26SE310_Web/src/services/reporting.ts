import { addDays, startOfWeek, todayVN } from '../utils/calendar'
import type { OperationalTrip, ReportDataset, ReportFilters, ReportGroup, ReportGroupRow, ReportSelection, ReportSummary } from '../types/reporting'
import { phaseLabel } from '../utils/academicCalendar'
import type { ReportPhase, ReportTripStatus } from '../types/reporting'
import type { AdminGet } from './apiClient'

export const reportNumber = (value: number|null, digits = 0) => value===null?'—':value.toLocaleString('vi-VN', { maximumFractionDigits: digits })
export const reportPercent = (value: number | null) => value === null ? '—' : reportNumber(value * 100, 1) + '%'
export const reportDuration = (minutes: number|null) => minutes===null?'—':Math.floor(Math.round(minutes)/60)+' giờ '+Math.round(minutes)%60+' phút'
export const reportClock = (minutes: number|null) => minutes===null?'—':String(Math.floor(minutes/60)%24).padStart(2,'0')+':'+String(Math.floor(minutes)%60).padStart(2,'0')+(minutes>=1440?' (+'+Math.floor(minutes/1440)+' ngày)':'')
export const isOnTime = (trip: OperationalTrip):boolean|null => trip.status!=='COMPLETED'||trip.actualArrival===null?null:trip.actualArrival<=trip.scheduledArrival+5
export const reportPhaseLabel=(phase:ReportPhase)=>phase==='LEGACY'?'Lịch đã lưu theo chuyến':phaseLabel(phase)
export const reportStatusLabels:Record<ReportTripStatus,string>={SCHEDULED:'Chưa chạy',PAUSED:'Tạm dừng',IN_PROGRESS:'Đang chạy',COMPLETED:'Hoàn thành',CANCELLED:'Đã hủy'}

export async function loadReportDataset(request:AdminGet,semesterId:number,signal?:AbortSignal,filters?:ReportFilters){
  const data=unpackReport(await request<unknown>('/admin/statistics?compact=true&semesterId='+semesterId+(filters?'&from='+filters.from+'&to='+filters.to+(filters.routeId?'&routeId='+filters.routeId:''):''),signal)) as ReportDataset
  if(data.source!=='DATABASE')throw new Error('Dữ liệu báo cáo không hợp lệ.')
  return data
}

export function filterReportTrips(data: ReportDataset, filters: ReportFilters): OperationalTrip[] {
  return data.trips.filter(trip => trip.date >= filters.from && trip.date <= filters.to && (!filters.routeId || trip.routeId === filters.routeId))
}

export function boardingAt(trip: OperationalTrip, _data: ReportDataset, stopId?: string) {
  return stopId?trip.boardings.filter(item=>trip.stops.find(stop=>stop.position===item.fromIndex)?.stopId===stopId):trip.boardings
}

export function summarizeReport(trips: OperationalTrip[], data: ReportDataset, stopId?: string): ReportSummary {
  const completed = trips.filter(trip => trip.status === 'COMPLETED')
  const boardings=trips.flatMap(trip=>boardingAt(trip,data,stopId))
  const reservations=trips.flatMap(trip=>stopId?trip.reservations.filter(item=>trip.stops.find(stop=>stop.position===item.fromIndex)?.stopId===stopId):trip.reservations)
  const operated=trips.filter(trip=>trip.startedAt!==null||trip.actualDeparture!==null||trip.status==='IN_PROGRESS'||trip.status==='COMPLETED')
  const measured=operated.filter(trip=>trip.distanceKm!==null&&trip.utilization!==null)
  const seatKm=measured.reduce((sum,trip)=>sum+trip.distanceKm!*trip.capacity,0)
  const knownPunctuality=completed.filter(trip=>isOnTime(trip)!==null)
  const total=(field:'distanceKm'|'drivingMinutes')=>operated.length>0&&operated.every(trip=>trip[field]!==null)?operated.reduce((sum,trip)=>sum+trip[field]!,0):null
  return {
    passengers: new Set(boardings.map(item => item.passengerId)).size,
    boardings:boardings.length,vehicles:new Set(operated.map(trip=>trip.vehicleId)).size,
    completed:completed.length,cancelled:trips.filter(trip=>trip.status==='CANCELLED').length,
    scheduled:trips.filter(trip=>trip.status==='SCHEDULED').length,paused:trips.filter(trip=>trip.status==='PAUSED').length,inProgress:trips.filter(trip=>trip.status==='IN_PROGRESS').length,
    bookings:reservations.filter(item=>!item.walkIn).length,cancelledBookings:reservations.filter(item=>item.status==='CANCELLED'&&item.cancellationReason!=='NO_SHOW').length,
    noShows:reservations.filter(item=>item.cancellationReason==='NO_SHOW').length,walkIns:boardings.filter(item=>item.walkIn).length,
    distanceKm:total('distanceKm'),drivingMinutes:total('drivingMinutes'),
    utilization:measured.length===operated.length&&seatKm>0?measured.reduce((sum,trip)=>sum+trip.utilization!*trip.distanceKm!*trip.capacity,0)/seatKm:null,
    onTime:knownPunctuality.length?knownPunctuality.filter(trip=>isOnTime(trip)===true).length/knownPunctuality.length:null,
  }
}

export function selectReportTrips(trips: OperationalTrip[], _data: ReportDataset, selection: ReportSelection) {
  return trips.filter(trip => {
    if (selection.group === 'slot') {
      const [from,to,slot,phase]=selection.id.split('|')
      return trip.date>=from&&trip.date<=to&&trip.slot===Number(slot)&&(!phase||trip.phase===phase)
    }
    if (selection.group === 'route') return trip.routeId === selection.id
    if (selection.group === 'vehicle') return trip.vehicleId === selection.id
    if (selection.group === 'driver') return trip.driverId === selection.id
    return trip.stops.slice(0,-1).some(stop=>stop.stopId===selection.id)
  })
}

export function reportGroups(trips: OperationalTrip[], data: ReportDataset, group: ReportGroup): ReportGroupRow[] {
  const catalog = group === 'route' ? data.routes : group === 'stop' ? data.stops : group === 'driver' ? data.drivers : data.vehicles.map(item => ({ ...item, name: item.plate }))
  return catalog.map(item => {
    const selection = { group, id: item.id, name: item.name }
    const selected = selectReportTrips(trips, data, selection)
    return { ...selection, trips: selected, summary: summarizeReport(selected, data, group === 'stop' ? item.id : undefined) }
  }).filter(item => item.trips.length > 0)
}

export function reportSegments(trip: OperationalTrip, _data: ReportDataset) {
  return trip.stops.slice(0,-1).map((stop,index)=>{
    const next=trip.stops[index+1],departure=stop.actualDepartureAt,arrival=next.actualArrivalAt
    return {name:stop.name+' → '+next.name,capacity:trip.capacity,passengers:departure&&arrival?trip.boardings.filter(person=>person.fromIndex<=stop.position&&person.toIndex>stop.position&&person.checkedInAt<=departure&&(person.alightedAt===null||person.alightedAt>=arrival)).length:null}
  })
}
export function reportSlotBuckets(trips: OperationalTrip[], data: ReportDataset, filters: ReportFilters, period: 'day' | 'week') {
  const buckets = []
  for (let cursor = period === 'week' ? startOfWeek(filters.from) : filters.from; cursor <= filters.to; cursor = addDays(cursor, period === 'week' ? 7 : 1)) {
    const end = period === 'week' ? addDays(cursor, 6) : cursor
    const from = cursor < filters.from ? filters.from : cursor
    const to = end > filters.to ? filters.to : end
    const calendar=data.calendar.filter(day=>day.date>=from&&day.date<=to)
    const intervalTrips=trips.filter(trip=>trip.date>=from&&trip.date<=to)
    const phases=new Set<ReportPhase>([...calendar.filter(day=>day.phase!=='OUTSIDE_SEMESTER').map(day=>day.phase as ReportPhase),...intervalTrips.map(trip=>trip.phase)])
    for(const phase of phases){
      const days=calendar.filter(day=>day.phase===phase)
      const phaseTrips=intervalTrips.filter(trip=>trip.phase===phase)
      const dates=[...days.map(day=>day.date),...phaseTrips.map(trip=>trip.date)].sort()
      const phaseFrom=dates[0],phaseTo=dates[dates.length-1]
      const slotMap=new Map<number,{slot:number;label:string}>()
      for(const day of days)for(const s of day.slots)slotMap.set(s.slot,s)
      for(const trip of phaseTrips)slotMap.set(trip.slot,{slot:trip.slot,label:trip.slotLabel})
      const slots=[...slotMap.values()].sort((a,b)=>a.slot-b.slot).map(s=>{
        const selected=phaseTrips.filter(trip=>trip.slot===s.slot)
        return {slot:s.slot,label:s.label,trips:selected,summary:summarizeReport(selected,data)}
      })
      buckets.push({from:phaseFrom,to:phaseTo,weekStart:cursor,phase,slots})
    }
  }
  return buckets
}

export function reportSlotPages(buckets:ReturnType<typeof reportSlotBuckets>,filters:ReportFilters){
  const weeks=new Map<string,typeof buckets>()
  for(const bucket of buckets){
    const week=startOfWeek(bucket.from)
    if(!weeks.has(week))weeks.set(week,[])
    weeks.get(week)!.push(bucket)
  }
  return [...weeks.entries()].map(([week,buckets])=>({from:week<filters.from?filters.from:week,to:addDays(week,6)>filters.to?filters.to:addDays(week,6),buckets}))
}

export function reportTrend(trips:OperationalTrip[],filters:ReportFilters,period:'day'|'week',asOf=todayVN()){
  const counts=new Map<string,number>()
  for(const trip of trips)counts.set(trip.date,(counts.get(trip.date)??0)+trip.boardings.length)
  const rows=[]
  const until=filters.to<asOf?filters.to:asOf
  for(let cursor=period==='week'?startOfWeek(filters.from):filters.from;cursor<=until;cursor=addDays(cursor,period==='week'?7:1)){
    const from=cursor<filters.from?filters.from:cursor
    if(from>until)break
    const end=period==='week'?addDays(cursor,6):cursor
    const to=end>until?until:end
    let boardings=0
    for(let date=from;date<=to;date=addDays(date,1))boardings+=counts.get(date)??0
    rows.push({from,to,boardings})
  }
  return rows
}

export function reportFrequency(trips:OperationalTrip[],filters:ReportFilters,asOf:string){
  const labels=['Thứ hai','Thứ ba','Thứ tư','Thứ năm','Thứ sáu','Thứ bảy','Chủ nhật']
  const weekdays=labels.map((label,day)=>({day,label,days:0,completed:0,boardings:0,averageCompleted:null as number|null,averageBoardings:null as number|null}))
  const weeks=new Map<string,{from:string;to:string;days:number;completed:number;boardings:number}>()
  const to=filters.to<asOf?filters.to:asOf
  for(let date=filters.from;date<=to;date=addDays(date,1)){
    const week=startOfWeek(date)
    if(!weeks.has(week))weeks.set(week,{from:date,to:date,days:0,completed:0,boardings:0})
    const row=weeks.get(week)!
    row.to=date;row.days++
    weekdays[(new Date(date+'T00:00:00Z').getUTCDay()+6)%7].days++
  }
  for(const trip of trips){
    if(trip.date<filters.from||trip.date>to||(filters.routeId&&trip.routeId!==filters.routeId))continue
    const week=weeks.get(startOfWeek(trip.date))!
    const weekday=weekdays[(new Date(trip.date+'T00:00:00Z').getUTCDay()+6)%7]
    const completed=trip.status==='COMPLETED'?1:0
    week.completed+=completed;weekday.completed+=completed
    week.boardings+=trip.boardings.length;weekday.boardings+=trip.boardings.length
  }
  for(const row of weekdays){
    if(row.days){row.averageCompleted=row.completed/row.days;row.averageBoardings=row.boardings/row.days}
  }
  return {weeks:[...weeks.values()].reverse(),weekdays}
}

export function downloadReportCsv(rows: unknown[][], filename: string) {
  const escape = (value: unknown) => {
    let text = String(value ?? '')
    if (typeof value === 'string' && /^[=+\-@\t\r]/.test(text)) text = "'" + text
    return '"' + text.replaceAll('"', '""') + '"'
  }
  const blob = new Blob(['\uFEFF' + rows.map(row => row.map(escape).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function unpackReport(value:unknown):unknown {
 if(Array.isArray(value))return value.map(unpackReport);
 if(value&&typeof value==='object'){
  const node=value as Record<string,unknown>;
  if(Array.isArray(node.$columns)&&Array.isArray(node.$rows))return (node.$rows as unknown[][]).map(row=>Object.fromEntries((node.$columns as string[]).map((key,i)=>[key,unpackReport(row[i])])));
  return Object.fromEntries(Object.entries(node).map(([key,item])=>[key,unpackReport(item)]));
 }
 return value;
}
