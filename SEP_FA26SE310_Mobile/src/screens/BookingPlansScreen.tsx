import { SemesterFilter } from '../components/SemesterFilter';
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, Text, View } from 'react-native';
import { SubPageHeader } from '../components/SubPageHeader';
import { BookingPlanForm } from '../components/BookingPlanForm';
import { ScheduleButton, scheduleStyles as styles, useSchedulePalette } from '../components/ScheduleControls';
import { useAppContext } from '../context/AppContext';
import { useTodayDate } from '../hooks/useTodayDate';
import { formatCalendarDate } from '../utils/calendarDate';
import { planStatus, type BookingPlan, type BookingPlanSummary } from '../types/scheduling';

export function BookingPlansScreen({ onBack }: { onBack: () => void }) {
  const { apiGet, apiPut, role, authSession,semesterId } = useAppContext(); const palette = useSchedulePalette(); const today = useTodayDate();
  const [plans, setPlans] = useState<BookingPlanSummary[]>([]); const [selected, setSelected] = useState<BookingPlan | null>(null);
  const [creating, setCreating] = useState(false); const [loading, setLoading] = useState(true); const [busy, setBusy] = useState(false);
  const [error, setError] = useState(''); const [attempt, setAttempt] = useState(0); const busyRef = useRef(false); const detailAbort=useRef<AbortController|null>(null);
  useEffect(() => {
    if (role !== 'lecturer' || !authSession) { setLoading(false); return; }
    const controller = new AbortController(); setLoading(true); setError('');
    apiGet<BookingPlanSummary[]>('/lecturer/booking-plans', controller.signal).then(data => { if (!Array.isArray(data)) throw new Error('Dữ liệu lịch không hợp lệ.'); if (!controller.signal.aborted) setPlans(data); })
      .catch(reason => { if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : 'Không thể tải lịch.'); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [apiGet, role, !!authSession, attempt]);
  useEffect(()=>{setSelected(null);setCreating(false);return()=>detailAbort.current?.abort();},[semesterId]);
  async function openPlan(id:number) {
    detailAbort.current?.abort();const controller=new AbortController();detailAbort.current=controller;setLoading(true);setError('');
    try{const plan=await apiGet<BookingPlan>('/lecturer/booking-plans/'+id,controller.signal);if(!controller.signal.aborted)setSelected(plan);}
    catch(e){if(!controller.signal.aborted)setError(e instanceof Error?e.message:'Không thể tải lịch.');}
    finally{if(!controller.signal.aborted)setLoading(false);}
  }
  function save(plan: BookingPlan) { setPlans(current => [plan, ...current.filter(item => item.planId !== plan.planId)]); setSelected(plan); setCreating(false); setError(''); }
  async function update(action: 'retry' | 'cancel') {
    if (!selected || busyRef.current) return;
    busyRef.current = true; setBusy(true); setError('');
    try { save(await apiPut<BookingPlan>('/lecturer/booking-plans/' + selected.planId + '/' + action, {})); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Không thể cập nhật lịch.'); }
    finally { busyRef.current = false; setBusy(false); }
  }
  const back = () => { if (busy || busyRef.current) return; if (creating) setCreating(false); else if (selected) { setSelected(null); setAttempt(value => value + 1); } else onBack(); };
  return <View style={[styles.screen, { backgroundColor: palette.background }]}><SubPageHeader title={creating ? 'Tạo lịch dài hạn' : 'Lịch dài hạn'} onBack={back} />
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled"><SemesterFilter disabled={busy || creating}/>
      {role !== 'lecturer' || !authSession ? <Text style={[styles.meta, { color: palette.muted }]}>Tính năng dành cho tài khoản giảng viên.</Text> : creating ? <BookingPlanForm onSaved={save} onBusy={value => { busyRef.current = value; setBusy(value); }} /> : <>
        {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
        {selected ? <>
          <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}><Text style={[styles.title, { color: palette.text }]}>{selected.boardingStop} → {selected.alightingStop}</Text>
            <Text style={[styles.meta, { color: palette.muted }]}>{selected.routeName} · Slot {selected.slot}</Text>
            <Text style={[styles.meta, { color: palette.text }]}>{formatCalendarDate(selected.startDate)} – {formatCalendarDate(selected.endDate)}</Text>
            <Text style={[styles.meta, { color: palette.muted }]}>{selected.days.filter(day => day.status === 'RESERVED' || day.status === 'CHECKED_IN').length}/{selected.days.length} ngày đã có chỗ · {selected.status === 'ACTIVE' ? 'Đang hoạt động' : 'Đã hủy'}</Text>
          </View>
          {selected.status === 'ACTIVE' ? <>
            {selected.days.some(day => !day.bookingId && day.status !== 'CANCELLED' && day.date >= today) ? <ScheduleButton title={busy ? 'Đang xử lý…' : 'Đặt ngày còn thiếu'} disabled={busy} onPress={() => { void update('retry'); }} /> : null}
            <ScheduleButton title="Hủy lịch" secondary disabled={busy} onPress={() => Alert.alert('Hủy lịch dài hạn?', 'Các ghế sắp tới chưa xác nhận lên xe sẽ được trả lại.', [{ text: 'Giữ lịch', style: 'cancel' }, { text: 'Hủy lịch', style: 'destructive', onPress: () => { void update('cancel'); } }])} />
          </> : null}
          {selected.days.map(day => <View key={day.date} style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}><View style={styles.row}><Text style={{ color: palette.text }}>{formatCalendarDate(day.date)}</Text><Text style={{ color: palette.muted }}>{planStatus[day.status]}</Text></View>{day.wishlistStatus ? <Text style={[styles.meta, { color: palette.muted }]}>{day.wishlistStatus === 'ACTIVE' ? 'Wishlist đang chờ' : day.wishlistStatus === 'FULFILLED' ? 'Wishlist đã có chỗ' : 'Wishlist đã rút'}</Text> : null}{day.wishlistNote ? <Text style={styles.error}>{day.wishlistNote}</Text> : null}{day.seatCode ? <Text style={[styles.meta, { color: palette.muted }]}>{day.time?.slice(0, 5)} · Ghế {day.seatCode}</Text> : null}</View>)}
        </> : <>
          <ScheduleButton title="Tạo lịch" onPress={() => { setError(''); setCreating(true); }} disabled={loading} />
          <ScheduleButton title="Tải lại" secondary onPress={() => setAttempt(value => value + 1)} disabled={loading} />
          {loading ? <ActivityIndicator /> : null}
          {!loading && !error && !plans.length ? <Text style={[styles.meta, { color: palette.muted }]}>Chưa có lịch dài hạn.</Text> : null}
          {plans.map(plan => <View key={plan.planId} style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}><Text style={[styles.title, { color: palette.text }]}>{plan.boardingStop} → {plan.alightingStop}</Text><Text style={[styles.meta, { color: palette.muted }]}>{formatCalendarDate(plan.startDate)} – {formatCalendarDate(plan.endDate)} · Slot {plan.slot}</Text><Text style={[styles.meta, { color: palette.muted }]}>{plan.status === 'ACTIVE' ? 'Đang hoạt động' : 'Đã hủy'}</Text><ScheduleButton title="Chi tiết" secondary disabled={loading} onPress={() => {void openPlan(plan.planId);}} /></View>)}
        </>}
      </>}
    </ScrollView>
  </View>;
}
