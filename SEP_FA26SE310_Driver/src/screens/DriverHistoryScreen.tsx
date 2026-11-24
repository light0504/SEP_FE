import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, Text, View } from 'react-native';
import { SubPageHeader } from '../components/SubPageHeader';
import { ScheduleSelect, ScheduleButton, scheduleStyles as styles, useSchedulePalette } from '../components/ScheduleControls';
import { LIST_PAGE_SIZE, ListPagination } from '../components/ListPagination';
import { DriverHistoryCard, type DriverHistoryItem } from '../components/DriverHistoryCard';
import { useCrewData } from '../hooks/useCrewData';
import { getTodayDate } from '../utils/calendarDate';
import { CrewTripScreen } from './CrewTripScreen';

interface Semester { semesterId: number; name: string; startDate: string; endDate: string }
interface History { semester: Semester; summary: Record<string, number>; items: DriverHistoryItem[]; page: number; totalPages: number; totalElements: number }
type Selection = { tripId: number; section: 'trip' | 'reports' };

export function DriverHistoryScreen({ onBack }: { onBack: () => void }) {
  const palette = useSchedulePalette();
  const terms = useCrewData<Semester[]>('/semesters');
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [semesterId, setSemesterId] = useState('');
  const [selected, setSelected] = useState<Selection | null>(null);
  const [version, setVersion] = useState(0);
  const [page, setPage] = useState(0);

  useEffect(() => {
    if (terms.data) setSemesterId(old => terms.data!.some(item => String(item.semesterId) === old) ? old
      : String((terms.data!.find(item => item.startDate <= getTodayDate() && item.endDate >= getTodayDate()) ?? terms.data![0])?.semesterId ?? ''));
  }, [terms.data]);

  const changePage = (next: number) => {
    setPage(next);
    scrollRef.current?.scrollTo({ y: 0, animated: true });
  };
  if (selected) return <CrewTripScreen key={selected.tripId} tripId={selected.tripId} initialSection={selected.section} historyOnly
    onBack={() => { setSelected(null); setVersion(value => value + 1); }} />;

  return <View style={[styles.screen, { backgroundColor: palette.background }]}>
    <SubPageHeader title="Lịch sử" onBack={onBack} />
    <ScrollView ref={scrollRef} contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={terms.loading} onRefresh={() => { terms.reload(); setVersion(value => value + 1); }} />}>
      {terms.loading ? <ActivityIndicator /> : terms.error
        ? <><Text accessibilityRole="alert" style={styles.error}>{terms.error}</Text><ScheduleButton title="Thử lại" onPress={terms.reload} /></>
        : <>
          <ScheduleSelect label="Học kỳ" value={semesterId} options={(terms.data ?? []).map(item => ({ value: String(item.semesterId), label: item.name }))}
            onChange={id => { setSemesterId(id); changePage(0); }} />
          {semesterId ? <DriverSemesterHistory key={semesterId + '-' + version} semesterId={semesterId} page={page}
            onPageChange={changePage} onSelect={setSelected} />
            : <Text style={[styles.meta, { color: palette.muted }]}>Chưa có học kỳ.</Text>}
        </>}
    </ScrollView>
  </View>;
}

function DriverSemesterHistory({ semesterId, page, onPageChange, onSelect }: {
  semesterId: string; page: number;
  onPageChange: (page: number) => void; onSelect: (selection: Selection) => void;
}) {
  const palette = useSchedulePalette();
  const { data, loading, error, reload } = useCrewData<History>('/staff/history?semesterId=' + semesterId + '&page=' + page + '&size=' + LIST_PAGE_SIZE);
  useEffect(() => {
    if (!loading && !error && data && page > 0 && page >= data.totalPages) onPageChange(Math.max(0, data.totalPages - 1));
  }, [data, loading, error, page, onPageChange]);
  if (loading) return <ActivityIndicator />;
  if (error) return <><Text accessibilityRole="alert" style={styles.error}>{error}</Text><ScheduleButton title="Thử lại" onPress={reload} /></>;
  if (!data) return null;
  return <>
    <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
      <Text style={[styles.title, { color: palette.text }]}>{data.semester.name}</Text>
      <Text style={{ fontSize: 30, fontWeight: '800', color: palette.text }}>{data.summary.COMPLETED} chuyến đã thực hiện</Text>
      <Text style={[styles.meta, { color: palette.muted }]}>{data.summary.CANCELLED} đã hủy · {data.summary.NOT_OPERATED} chưa thực hiện</Text>
      {data.summary.IN_PROGRESS > 0 && <Text style={[styles.meta, { color: palette.muted }]}>{data.summary.IN_PROGRESS} đang thực hiện</Text>}
    </View>
    {!data.items.length ? <Text style={[styles.meta, { color: palette.muted }]}>Chưa có lịch sử trong học kỳ này.</Text>
      : data.items.map(item => <DriverHistoryCard key={item.tripId} item={item}
        onView={() => onSelect({ tripId: item.tripId, section: 'trip' })}
        onReport={() => onSelect({ tripId: item.tripId, section: 'reports' })} />)}
    <ListPagination page={data.page} totalElements={data.totalElements} totalPages={data.totalPages}
      onPageChange={onPageChange} />
  </>;
}
