import React, { useEffect, useState } from 'react';
import { ActivityIndicator, AppState, RefreshControl, ScrollView, Text, View } from 'react-native';
import { SubPageHeader } from '../components/SubPageHeader';
import { SemesterFilter } from '../components/SemesterFilter';
import { ScheduleButton, scheduleStyles as styles, useSchedulePalette } from '../components/ScheduleControls';
import { useAppContext } from '../context/AppContext';
import { localizeUserMessage } from '../utils/localizeUserMessage';
import type { PassengerNotice } from '../types/notifications';
import { formatBookingTimestamp } from '../utils/bookingPresentation';

export function NotificationsScreen({ onBack }: { onBack: () => void }) {
  const { apiGet, authSession, markNotificationsRead } = useAppContext();
  const palette = useSchedulePalette();
  const [rows, setRows] = useState<PassengerNotice[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [version, setVersion] = useState(0);
  useEffect(() => {
    if (!authSession) { setRows([]); setLoading(false); return; }
    const controller = new AbortController();
    let pending = false; let knownVersion='';
    setLoading(true); setRows([]); setError('');
    async function load() {
      if (pending || controller.signal.aborted) return;
      pending = true;
      try {
        const snapshot=await apiGet<{version:string;items?:PassengerNotice[]}>('/student/notifications?compact=true'+(knownVersion?'&knownVersion='+encodeURIComponent(knownVersion):''),controller.signal);
        if(controller.signal.aborted)return;knownVersion=snapshot.version;
        if(!snapshot.items){setError('');return;}
        const items=snapshot.items;
        if (!controller.signal.aborted) {
          setRows(items); setError('');
          const unread = items.filter(item => !item.readAt);
          if (unread.length) await markNotificationsRead(unread.map(item => ({ notificationId: item.notificationId, createdAt: item.createdAt })), controller.signal);
        }
      } catch (reason) {
        knownVersion='';
        if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : 'Không thể tải thông báo.');
      } finally { pending = false; if (!controller.signal.aborted) setLoading(false); }
    }
    void load();
    const timer = setInterval(() => { if (AppState.currentState === 'active') void load(); }, 5000);
    const listener = AppState.addEventListener('change', state => { if (state === 'active') void load(); });
    return () => { controller.abort(); clearInterval(timer); listener.remove(); };
  }, [apiGet, !!authSession, markNotificationsRead, version]);

  return <View style={[styles.screen, { backgroundColor: palette.background }]}>
    <SubPageHeader title="Thông báo" onBack={onBack} />
    <ScrollView contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={loading} onRefresh={() => setVersion(value => value + 1)} />}>
      <SemesterFilter />
      {loading ? <ActivityIndicator /> : error ? <><Text accessibilityRole="alert" style={styles.error}>{error}</Text><ScheduleButton title="Thử lại" onPress={() => setVersion(value => value + 1)} /></>
        : !rows.length ? <Text style={[styles.meta, { color: palette.muted }]}>Chưa có thông báo mới.</Text>
        : rows.map(item => <View key={item.notificationId} style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
          <Text style={[styles.meta, { color: palette.text }]}>{localizeUserMessage(item.message, 'Thông báo mới.')}</Text>
          <Text style={[styles.meta, { color: palette.muted }]}>{formatBookingTimestamp(item.createdAt)}</Text>
        </View>)}
    </ScrollView>
  </View>;
}
