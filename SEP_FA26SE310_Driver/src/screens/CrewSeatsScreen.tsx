import React, { useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, Text, View } from 'react-native';
import { ScheduleButton, ScheduleSelect, scheduleStyles as s, useSchedulePalette } from '../components/ScheduleControls';
import { SubPageHeader } from '../components/SubPageHeader';
import { blocksBoarding } from '../utils/crewSeats';
import { passengerLabels, type CrewDetail } from '../types/crew';

interface Props {
  detail: CrewDetail; busy: boolean; loading: boolean; error: string;
  onBack: () => void; onReload: () => void;
}

export function CrewSeatsScreen({ detail, busy, loading, error, onBack, onReload }: Props) {
  const p = useSchedulePalette();
  const [seatId, setSeatId] = useState('');
  const [destinationId, setDestinationId] = useState('');
  const { trip, operation, passengers } = detail;
  const currentStop = trip.stops.find(stop => stop.position === operation.currentStopPosition);
  const laterStops = trip.stops.filter(stop => currentStop && stop.position > currentStop.position);
  const destination = laterStops.find(stop => String(stop.tripStopId) === destinationId);
  const selectedSeat = detail.seats.find(seat => String(seat.seatId) === seatId);
  const seatPassengers = passengers.filter(passenger => passenger.seatCode === selectedSeat?.seatCode);

  return <View style={[s.screen, { backgroundColor: p.background }]}>
    <SubPageHeader title="Ghế theo chặng" onBack={() => { if (!busy) onBack(); }} />
    <ScrollView contentContainerStyle={s.content} refreshControl={<RefreshControl refreshing={loading} onRefresh={onReload} enabled={!busy} />}>
      {currentStop ? <Text style={[s.title, { color: p.text }]}>{currentStop.name}</Text> : null}
      {loading ? <ActivityIndicator /> : null}
      {error ? <><Text accessibilityRole="alert" style={s.error}>{error}</Text><ScheduleButton title="Thử lại" onPress={onReload} /></> : null}
      {!loading && !error && !detail.seats.length ? <Text style={s.error}>Chưa có dữ liệu ghế.</Text> : null}
      {laterStops.length ? <ScheduleSelect label="Điểm trả" value={destinationId}
        options={laterStops.map(stop => ({ value: String(stop.tripStopId), label: stop.name }))} disabled={busy || loading} onChange={setDestinationId} /> : null}
      <ScheduleSelect label="Ghế" value={seatId} disabled={busy || loading} options={detail.seats.map(seat => {
        const blocked = !!currentStop && !!destination && passengers.some(passenger => passenger.seatCode === seat.seatCode && blocksBoarding(passenger, currentStop.position, destination.position));
        return { value: String(seat.seatId), label: seat.seatCode + (destination ? blocked ? ' · Đã có người' : ' · Trống trên chặng' : '') };
      })} onChange={setSeatId} />
      {selectedSeat ? <View style={[s.card, { backgroundColor: p.surface, borderColor: p.border }]}>
        <Text style={[s.title, { color: p.text }]}>Ghế {selectedSeat.seatCode}</Text>
        {!seatPassengers.length ? <Text style={[s.meta, { color: p.muted }]}>Chưa có lượt đặt.</Text> : null}
        {seatPassengers.map(passenger => <View key={passenger.bookingId} style={s.row}>
          <Text style={[s.meta, { color: p.text, flex: 1 }]}>{passenger.boardingStop} → {passenger.alightingStop}</Text>
          <Text style={[s.meta, { color: p.muted }]}>{passengerLabels[passenger.status] || passenger.status}</Text>
        </View>)}
      </View> : null}
    </ScrollView>
  </View>;
}
