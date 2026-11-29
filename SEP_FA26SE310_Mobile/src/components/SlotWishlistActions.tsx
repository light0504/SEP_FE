import React, { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import type { StudentTrip } from '../types/studentTrips';
import { useWishlists } from '../hooks/useWishlists';
import { ScheduleButton, ScheduleSelect, scheduleStyles as styles, useSchedulePalette } from './ScheduleControls';
import {useAcademicSlots} from '../hooks/useAcademicSlots';

export function SlotWishlistActions({ trips, routeId, boardingStopId, alightingStopId, date, selectedSlot }: { trips: StudentTrip[]; routeId: number; boardingStopId: number; alightingStopId: number; date: string; selectedSlot?: number }) {
  const palette = useSchedulePalette(); const wishlist = useWishlists(); const [emptySlot, setEmptySlot] = useState('');
  const school=useAcademicSlots(date);
  const slots=school.slots.map(s=>s.slot),label=(slot:number)=>school.slots.find(s=>s.slot===slot)?.label??'Slot '+slot;
  useEffect(()=>setEmptySlot(''),[date]);
  const empty = trips.length === 0;
  const targetSlot = selectedSlot || Number(emptySlot);
  const fullSlots = empty ? targetSlot&&slots.includes(targetSlot)?[targetSlot]:[] : slots.filter(slot => { const items = trips.filter(trip => trip.slot === slot); return items.length > 0 && items.every(trip => trip.availableSeats === 0); });
  if (!empty && !fullSlots.length) return null;
  return <View style={{ gap: 10 }}>
    {empty ? <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}><Text style={[styles.title, { color: palette.text }]}>Thêm wishlist cho ngày này?</Text>
      {!selectedSlot ? <ScheduleSelect label="Slot muốn đi *" value={emptySlot} options={school.slots.map(s=>({value:String(s.slot),label:s.label}))} disabled={wishlist.busy||school.loading} onChange={setEmptySlot} /> : <Text style={[styles.meta, { color: palette.muted }]}>{label(selectedSlot)}</Text>}
    </View> : null}
    {wishlist.error ? <View><Text accessibilityRole="alert" style={styles.error}>{wishlist.error}</Text><ScheduleButton title="Tải lại wishlist" secondary onPress={wishlist.reload} disabled={wishlist.loading || wishlist.busy} /></View> : null}
    {fullSlots.map(slot => {
      const saved = wishlist.items.find(item => item.routeId === routeId && item.date === date && item.slot === slot && item.status === 'ACTIVE');
      const sameInterval = saved?.boardingStopId === boardingStopId && saved?.alightingStopId === alightingStopId;
      return <View key={slot} style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
        {!empty ? <Text style={[styles.title, { color: palette.text }]}>{label(slot)} · Hết ghế</Text> : null}
        {saved ? <><Text style={[styles.meta, { color: palette.muted }]}>{sameInterval ? 'Đã thêm wishlist.' : 'Wishlist hiện tại: ' + saved.boardingStop + ' → ' + saved.alightingStop}</Text><ScheduleButton title="Rút wishlist" secondary disabled={wishlist.busy} onPress={() => { void wishlist.cancel(saved.wishlistId); }} /></> : <ScheduleButton title={'Thêm wishlist · '+label(slot)} disabled={wishlist.loading || wishlist.busy||school.loading||!!school.error} onPress={() => { void wishlist.join({ routeId, boardingStopId, alightingStopId, date, slot }); }} />}
      </View>;
    })}
  </View>;
}
