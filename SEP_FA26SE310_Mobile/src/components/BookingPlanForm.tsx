import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Switch, Text, TouchableOpacity, View } from 'react-native';
import { useAppContext } from '../context/AppContext';
import { useStudentRoutes } from '../hooks/useStudentRoutes';
import { useTodayDate } from '../hooks/useTodayDate';
import { addCalendarDays, formatCalendarDate, isBookableDate } from '../utils/calendarDate';
import { ScheduleButton, ScheduleDate, ScheduleSelect, scheduleStyles as styles, useSchedulePalette } from './ScheduleControls';
import { planStatus, type BookingPlan, type PlanInput, type PlanPreview } from '../types/scheduling';
import { colors } from '../theme/colors';
import {schoolSlots} from '../utils/academicCalendar';

export function BookingPlanForm({ onSaved, onBusy }: { onSaved: (plan: BookingPlan) => void; onBusy: (busy: boolean) => void }) {
  const palette = useSchedulePalette(); const { apiPost,semesters,semesterId } = useAppContext(); const today = useTodayDate();
  const { routes, routeId, selectRoute, stops, routesLoading, stopsLoading, routesError, stopsError, retryRoutes, retryStops } = useStudentRoutes();
  const [origin, setOrigin] = useState(''); const [destination, setDestination] = useState('');
  const semester=semesters.find(item=>String(item.semesterId)===semesterId);
  const first=semester&&semester.startDate>today?semester.startDate:today;
  const [startDate, setStartDate] = useState(first); const [endDate, setEndDate] = useState(semester?.endDate??addCalendarDays(first,29));
  const [weekdays, setWeekdays] = useState([1, 2, 3, 4, 5]); const [slot, setSlot] = useState('1');
  const firstSlots=schoolSlots(semester,startDate),lastSlots=schoolSlots(semester,endDate);
  const commonSlots=firstSlots.slice(0,Math.min(firstSlots.length,lastSlots.length));
  const slotChoices=commonSlots.map(s=>({value:String(s.slot),label:firstSlots[0]?.label===lastSlots[0]?.label?s.label:'Khung xe '+s.slot}));
  useEffect(()=>{if(slot&&!commonSlots.some(s=>String(s.slot)===slot))setSlot('')},[slot,commonSlots.length]);
  const [preview, setPreview] = useState<PlanPreview | null>(null); const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
  const [wishlistMissingTrips, setWishlistMissingTrips] = useState(false);
  const busyRef = useRef(false); const requestKey = useRef<string | null>(null);
  const signature = JSON.stringify({ routeId, origin, destination, startDate, endDate, weekdays: [...weekdays].sort(), slot });
  useEffect(() => { setOrigin(''); setDestination(''); }, [routeId]);
  useEffect(() => { setPreview(null); setError(''); setWishlistMissingTrips(false); requestKey.current = null; }, [signature]);
  useEffect(() => { requestKey.current = null; }, [wishlistMissingTrips]);
  const missingCount = preview?.days.filter(day => day.status === 'NO_TRIP').length ?? 0;
  const originIndex = stops.findIndex(stop => String(stop.stopId) === origin);
  const destinationIndex = stops.findIndex(stop => String(stop.stopId) === destination);
  const rangeDays = (Date.parse(endDate + 'T00:00:00Z') - Date.parse(startDate + 'T00:00:00Z')) / 86400000 + 1;
  const valid = !!routeId && !!slot && commonSlots.some(s=>String(s.slot)===slot) && originIndex >= 0 && destinationIndex > originIndex && weekdays.length > 0 && isBookableDate(startDate, today) && isBookableDate(endDate, startDate) && rangeDays <= 366 && !!semester && startDate>=semester.startDate && endDate<=semester.endDate && !routesLoading && !stopsLoading && !routesError && !stopsError;
  const input = (): PlanInput => ({ routeId: routeId!, boardingStopId: Number(origin), alightingStopId: Number(destination), startDate, endDate, weekdays: [...weekdays].sort((a, b) => a - b), slot: Number(slot) });
  async function run(commit: boolean) {
    if (!valid || busyRef.current) return;
    busyRef.current = true; setBusy(true); onBusy(true); setError('');
    try {
      if (commit) {
        if (!preview) return;
        requestKey.current ??= 'schedule-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2);
        const plan = await apiPost<BookingPlan>('/lecturer/booking-plans', { ...input(), wishlistMissingTrips: wishlistMissingTrips && missingCount > 0, idempotencyKey: requestKey.current });
        onSaved(plan);
      } else setPreview(await apiPost<PlanPreview>('/lecturer/booking-plans/preview', input()));
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Không thể đặt lịch.'); }
    finally { busyRef.current = false; setBusy(false); onBusy(false); }
  }
  return <View><Text style={[styles.meta,{color:palette.muted}]}>{semester?.name} · {semester?.startDate} – {semester?.endDate}</Text>
    <ScheduleSelect label="Tuyến xe *" value={routeId === null ? '' : String(routeId)} options={routes.map(route => ({ value: String(route.routeId), label: route.name }))} disabled={busy || routesLoading} onChange={value => selectRoute(Number(value))} />
    {routesLoading || stopsLoading ? <ActivityIndicator /> : null}
    {routesError ? <View><Text style={styles.error}>{routesError}</Text><ScheduleButton title="Tải lại tuyến" secondary onPress={retryRoutes} disabled={busy} /></View> : null}
    {stopsError ? <View><Text style={styles.error}>{stopsError}</Text><ScheduleButton title="Tải lại điểm dừng" secondary onPress={retryStops} disabled={busy} /></View> : null}
    <ScheduleSelect label="Điểm xuất phát *" value={origin} options={stops.slice(0, -1).map(stop => ({ value: String(stop.stopId), label: stop.name }))} disabled={busy || stopsLoading} onChange={value => { setOrigin(value); if (stops.findIndex(stop => String(stop.stopId) === value) >= destinationIndex) setDestination(''); }} />
    <ScheduleSelect label="Điểm đến *" value={destination} options={stops.filter((_, index) => index > originIndex && originIndex >= 0).map(stop => ({ value: String(stop.stopId), label: stop.name }))} disabled={busy || stopsLoading || !origin} onChange={setDestination} />
    <View pointerEvents={busy ? 'none' : 'auto'}>
      <ScheduleDate disabled={busy} label="Từ ngày *" value={startDate} minimum={today} onChange={date => { setStartDate(date); if (endDate < date) setEndDate(date); }} />
      <ScheduleDate disabled={busy} label="Đến ngày *" value={endDate} minimum={startDate < today ? today : startDate} onChange={setEndDate} />
    </View>
    {semester&&(startDate<semester.startDate||endDate>semester.endDate)?<Text style={styles.error}>Chọn ngày trong {semester.name}.</Text>:null}
    <Text style={[styles.label, { color: palette.muted }]}>Lặp lại vào *</Text>
    <View style={[styles.chips, { marginBottom: 16 }]}>{[1, 2, 3, 4, 5, 6, 7].map(day => {
      const selected = weekdays.includes(day);
      return <TouchableOpacity key={day} accessibilityRole="checkbox" accessibilityLabel={day === 7 ? 'Chủ nhật' : 'Thứ ' + (day + 1)} accessibilityState={{ checked: selected, disabled: busy }} disabled={busy} onPress={() => setWeekdays(current => current.includes(day) ? current.filter(value => value !== day) : [...current, day])} style={[styles.chip, { borderColor: selected ? colors.green : palette.border, backgroundColor: selected ? colors.green : palette.surface }]}><Text style={{ color: selected ? colors.white : palette.text }}>{day === 7 ? 'CN' : 'T' + (day + 1)}</Text></TouchableOpacity>;
    })}</View>
    <ScheduleSelect label="Slot *" value={slot} options={slotChoices} disabled={busy} onChange={setSlot} />
    {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
    <ScheduleButton title={busy ? 'Đang xử lý…' : 'Xem trước'} disabled={!valid || busy} onPress={() => { void run(false); }} />
    {preview ? <View style={{ marginTop: 18, gap: 10 }}>
      <Text style={[styles.title, { color: palette.text }]}>{preview.availableCount}/{preview.totalDates} ngày có ghế</Text>
      <Text style={[styles.meta, { color: palette.muted }]}>Tự chọn một ghế trống cho mỗi ngày có chuyến. Ngày còn thiếu có thể đặt bổ sung sau.</Text>
      {missingCount > 0 ? <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}><View style={styles.row}><Text style={[styles.meta, { color: palette.text, flex: 1 }]}>Thêm wishlist cho {missingCount} ngày chưa có chuyến?</Text><Switch accessibilityLabel={'Thêm wishlist cho ' + missingCount + ' ngày chưa có chuyến'} value={wishlistMissingTrips} disabled={busy} onValueChange={setWishlistMissingTrips} trackColor={{ true: colors.green }} /></View><Text style={[styles.meta, { color: palette.muted }]}>Wishlist ghi nhận nhu cầu, chưa giữ ghế.</Text></View> : null}
      {preview.days.map(day => <View key={day.date} style={[styles.row, { paddingVertical: 9, borderBottomWidth: 1, borderColor: palette.border }]}><Text style={{ color: palette.text }}>{formatCalendarDate(day.date)}</Text><Text style={{ color: palette.muted,flex:1,textAlign:'right' }}>{day.time ? day.time.slice(0, 5) + ' · ' : ''}{planStatus[day.status]}</Text></View>)}
      <ScheduleButton title={busy ? 'Đang lưu…' : 'Xác nhận lịch'} disabled={busy || !valid} onPress={() => { void run(true); }} />
    </View> : null}
  </View>;
}
