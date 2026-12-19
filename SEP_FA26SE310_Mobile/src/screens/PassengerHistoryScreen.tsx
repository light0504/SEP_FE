import {BookingFeedbackScreen} from './BookingFeedbackScreen';
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, Text, View } from 'react-native';
import { SubPageHeader } from '../components/SubPageHeader';
import { SemesterFilter } from '../components/SemesterFilter';
import { BookingCard } from '../components/BookingCard';
import { LIST_PAGE_SIZE, ListPagination } from '../components/ListPagination';
import { ScheduleButton, scheduleStyles as styles, useSchedulePalette } from '../components/ScheduleControls';
import { useAppContext } from '../context/AppContext';
import type { StudentBooking } from '../types/studentBookings';
import type { Semester } from '../types/semester';

interface History {
  semester: Semester;
  summary: Record<string, number>;
  items: { booking: StudentBooking; usageStatus: string }[];
  page: number;
  totalPages: number;
  totalElements: number;
}

export function PassengerHistoryScreen({ onBack }: { onBack: () => void }) {
  const { apiGet, semesterId } = useAppContext();
  const palette = useSchedulePalette();
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [data, setData] = useState<History | null>(null);
  const [pagination, setPagination] = useState({ semesterId, page: 0 });
  const page = pagination.semesterId === semesterId ? pagination.page : 0;
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [version, setVersion] = useState(0);
  const [reviewBooking,setReviewBooking]=useState<StudentBooking|null>(null);

  useEffect(() => {
    setData(null);
    setError('');
    if (!semesterId) { setLoading(false); return; }
    const controller = new AbortController();
    setLoading(true);
    apiGet<History>('/student/history?semesterId=' + semesterId + '&page=' + page + '&size=' + LIST_PAGE_SIZE, controller.signal)
      .then(value => {
        if (controller.signal.aborted) return;
        if (page > 0 && page >= value.totalPages) {
          setPagination({ semesterId, page: Math.max(0, value.totalPages - 1) });
        } else setData(value);
      })
      .catch(reason => { if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : 'Không thể tải lịch sử.'); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [apiGet, semesterId, page, version]);

  const changePage = (next: number) => {
    setPagination({ semesterId, page: next });
    scrollRef.current?.scrollTo({ y: 0, animated: true });
  };

  if(reviewBooking)return <BookingFeedbackScreen booking={reviewBooking} onBack={()=>setReviewBooking(null)}/>;
  return <View style={[styles.screen, { backgroundColor: palette.background }]}>
    <SubPageHeader title="Lịch sử" onBack={onBack} />
    <ScrollView ref={scrollRef} contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={() => setVersion(value => value + 1)} />}>
      <SemesterFilter allowAll={false} />
      {!semesterId ? <Text style={[styles.meta, { color: palette.muted }]}>Chọn học kỳ.</Text>
        : loading ? <ActivityIndicator />
        : error ? <><Text accessibilityRole="alert" style={styles.error}>{error}</Text><ScheduleButton title="Thử lại" onPress={() => setVersion(value => value + 1)} /></>
        : data ? <>
          <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
            <Text style={[styles.title, { color: palette.text }]}>{data.semester.name}</Text>
            <Text style={{ fontSize: 30, fontWeight: '800', color: palette.text }}>{data.summary.TRAVELLED} lượt đã đi</Text>
            <Text style={[styles.meta, { color: palette.muted }]}>{data.summary.CANCELLED} đã hủy · {data.summary.NO_SHOW} vắng mặt · {data.summary.UNUSED} không sử dụng</Text>
            {data.summary.ON_BOARD > 0 && <Text style={[styles.meta, { color: palette.muted }]}>{data.summary.ON_BOARD} đang trên xe</Text>}
          </View>
          {!data.items.length ? <Text style={[styles.meta, { color: palette.muted }]}>Chưa có lịch sử trong học kỳ này.</Text>
            : data.items.map(item => <BookingCard key={item.booking.bookingId} booking={{ ...item.booking, usageStatus: item.usageStatus }} onFeedback={item.booking.alightedAt?()=>setReviewBooking(item.booking):undefined} />)}
          <ListPagination page={data.page} totalElements={data.totalElements} totalPages={data.totalPages}
            onPageChange={changePage} />
        </> : null}
    </ScrollView>
  </View>;
}
