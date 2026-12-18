import React, { useEffect, useRef, useState } from 'react';
import { ScrollView, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { ScheduleButton, ScheduleSelect, useSchedulePalette, scheduleStyles as s } from '../components/ScheduleControls';
import { useAppContext } from '../context/AppContext';
import { reportCategories, reportPriorities, type CrewReportReceipt, type CrewTrip } from '../types/crew';

export function CrewReportsScreen({ trip, executionStatus, onBusy }: { trip: CrewTrip['trip']; executionStatus: string; onBusy: (value: boolean) => void }) {
  const p = useSchedulePalette();
  const { apiPost } = useAppContext();
  const [category, setCategory] = useState('VEHICLE');
  const [priority, setPriority] = useState('NORMAL');
  const [location, setLocation] = useState('');
  const [description, setDescription] = useState('');
  const [cancellationRequested, setCancellationRequested] = useState(false);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState('');
  const [notice, setNotice] = useState('');
  const pending = useRef(false);
  const key = useRef<{ signature: string; value: string } | null>(null);
  const canRequestCancellation = executionStatus === 'READY' && trip.status !== 'CANCELLED'
    && Date.parse(trip.date + 'T' + trip.time + '+07:00') > Date.now();

  useEffect(() => { onBusy(busy); return () => onBusy(false); }, [busy, onBusy]);
  const submit = async () => {
    if (pending.current || !description.trim()) return;
    pending.current = true; setBusy(true); setFormError(''); setNotice('');
    const body = { category, priority, location: location.trim(), description: description.trim(), cancellationRequested: canRequestCancellation && cancellationRequested };
    const signature = JSON.stringify(body);
    if (key.current?.signature !== signature) key.current = { signature, value: 'report-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2) };
    try {
      await apiPost<CrewReportReceipt>('/staff/trips/' + trip.tripId + '/reports?compact=true', { ...body, idempotencyKey: key.current.value });
      setDescription(''); setLocation(''); setCancellationRequested(false); key.current = null; setNotice('Đã gửi báo cáo');
    } catch (reason) { setFormError(reason instanceof Error ? reason.message : 'Không thể gửi báo cáo.'); }
    finally { pending.current = false; setBusy(false); }
  };
  return <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.content}>
    <View style={[s.card, { backgroundColor: p.surface, borderColor: p.border }]}>
      <Text style={[s.title, { color: p.text }]}>{trip.vehicle} · {trip.routeName}</Text>
      <ScheduleSelect label="Loại sự cố" value={category} options={reportCategories} onChange={setCategory} disabled={busy} />
      <ScheduleSelect label="Mức độ" value={priority} options={reportPriorities} onChange={setPriority} disabled={busy} />
      <Text style={[s.label, { color: p.muted }]}>Vị trí</Text>
      <TextInput accessibilityLabel="Vị trí sự cố" editable={!busy} maxLength={200} value={location} onChangeText={setLocation} style={[s.control, { color: p.text, borderColor: p.border }]} />
      <Text style={[s.label, { color: p.muted }]}>Mô tả *</Text>
      <TextInput accessibilityLabel="Mô tả sự cố" editable={!busy} multiline textAlignVertical="top" maxLength={1000} value={description} onChangeText={setDescription} style={[s.control, { minHeight: 110, color: p.text, borderColor: p.border }]} />
      {canRequestCancellation ? <TouchableOpacity accessibilityRole="checkbox" accessibilityState={{ checked: cancellationRequested, disabled: busy }}
        disabled={busy} onPress={() => setCancellationRequested(value => !value)} style={[s.row, { minHeight: 48, justifyContent: 'flex-start' }]}>
        <Text style={{ color: p.text, fontSize: 22 }}>{cancellationRequested ? '☑' : '☐'}</Text>
        <Text style={{ color: p.text }}>Yêu cầu hủy chuyến</Text>
      </TouchableOpacity> : null}
      {formError ? <Text accessibilityRole="alert" style={s.error}>{formError}</Text> : null}
      {notice ? <Text accessibilityLiveRegion="polite" style={{ color: p.text }}>{notice}</Text> : null}
      <ScheduleButton title={busy ? 'Đang gửi…' : 'Gửi báo cáo'} disabled={busy || !description.trim()} onPress={() => void submit()} />
    </View>
  </ScrollView>;
}
