import React, { useRef, useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { ScheduleButton, useSchedulePalette, scheduleStyles as s } from '../components/ScheduleControls';
import { ListPagination, LIST_PAGE_SIZE } from '../components/ListPagination';
import { SubPageHeader } from '../components/SubPageHeader';
import { useCrewData } from '../hooks/useCrewData';
import { reportCategories, reportPriorities, reportStatuses, type CrewReport } from '../types/crew';
import { formatBookingTimestamp } from '../utils/bookingPresentation';

interface ReportsPage { items: CrewReport[]; page: number; totalElements: number; totalPages: number }

export function DriverReportsScreen({ onBack }: { onBack: () => void }) {
  const p = useSchedulePalette();
  const [page, setPage] = useState(0);
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const changePage = (next: number) => { setPage(next); scrollRef.current?.scrollTo({ y: 0, animated: true }); };
  const { data, loading, error, reload } = useCrewData<ReportsPage>('/staff/reports?page=' + page + '&size=' + LIST_PAGE_SIZE);
  return <View style={[s.screen, { backgroundColor: p.background }]}>
    <SubPageHeader title="Báo cáo đã gửi" onBack={onBack} />
    <ScrollView ref={scrollRef} contentContainerStyle={s.content} refreshControl={<RefreshControl refreshing={loading} onRefresh={reload} />}>
    <View style={[s.row, { justifyContent: 'flex-end' }]}>
      <TouchableOpacity accessibilityRole="button" disabled={loading} onPress={reload} style={{ padding: 10 }}><Text style={{ color: p.text }}>Tải lại</Text></TouchableOpacity>
    </View>
    {loading ? <ActivityIndicator /> : error ? <><Text accessibilityRole="alert" style={s.error}>{error}</Text><ScheduleButton title="Thử lại" onPress={reload} /></>
      : !data?.items.length ? <Text style={[s.meta, { color: p.muted }]}>Chưa có báo cáo.</Text>
      : <>{data.items.map(item => <ReportCard key={item.reportId} item={item} />)}
        <ListPagination page={data.page} totalElements={data.totalElements} totalPages={data.totalPages} onPageChange={changePage} />
      </>}
    </ScrollView>
  </View>;
}

function ReportCard({ item }: { item: CrewReport }) {
  const p = useSchedulePalette();
  const [expanded, setExpanded] = useState(false);
  return <View style={[s.card, { backgroundColor: p.surface, borderColor: p.border }]}>
    <View style={s.row}><Text style={[s.title, { color: p.text }]}>{item.routeName}</Text><Text style={{ color: p.muted }}>{reportStatuses[item.status]}</Text></View>
    <Text style={[s.meta, { color: p.muted }]}>{[item.departureAt ? formatBookingTimestamp(item.departureAt) : null, item.vehicle].filter(Boolean).join(' · ')}</Text>
    <Text style={[s.meta, { color: p.text }]}>{reportCategories.find(value => value.value === item.category)?.label}{item.cancellationRequested ? item.cancellationDecision === 'APPROVED' ? ' · Đã duyệt hủy' : item.cancellationDecision === 'DECLINED' ? ' · Từ chối hủy' : ' · Chờ duyệt hủy' : ''}</Text>
    <TouchableOpacity accessibilityRole="button" accessibilityState={{ expanded }} onPress={() => setExpanded(value => !value)}
      style={{ minHeight: 44, justifyContent: 'center' }}><Text style={{ color: p.text, fontWeight: '700' }}>{expanded ? 'Thu gọn ⌃' : 'Chi tiết ⌄'}</Text></TouchableOpacity>
    {expanded ? <>
      <Text style={[s.meta, { color: p.muted }]}>{formatBookingTimestamp(item.createdAt)} · {reportPriorities.find(value => value.value === item.priority)?.label}</Text>
      {item.location ? <Text style={[s.meta, { color: p.text }]}>{item.location}</Text> : null}
      <Text style={[s.meta, { color: p.text }]}>{item.description}</Text>
      {item.resolution ? <Text style={[s.meta, { color: p.text }]}>Xử lý: {item.resolution}</Text> : null}
    </> : null}
  </View>;
}
