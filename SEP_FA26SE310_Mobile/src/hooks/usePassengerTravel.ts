import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { useAppContext } from '../context/AppContext';
import { emitTravelUpdate, subscribeTravelUpdates } from '../services/travelUpdates';

export interface TravelBooking {
  bookingId: number;
  boardingStop: string;
  alightingStop: string;
  seatCode: string;
  status: 'RESERVED' | 'CHECKED_IN';
  executionStatus: 'READY' | 'IN_PROGRESS';
  departureAt: string;
}

export function usePassengerTravel(active: boolean) {
  const { apiGet, profile, unreadNotificationCount } = useAppContext();
  const [snapshot,setSnapshot] = useState<{account:string;rows:TravelBooking[]} | null>(null);
  const lastUnread=useRef(unreadNotificationCount);
  useEffect(()=>{
    if(active&&unreadNotificationCount>lastUnread.current)emitTravelUpdate();
    lastUnread.current=unreadNotificationCount;
  },[active,unreadNotificationCount]);
  useEffect(() => {
    if (!active) { setSnapshot(null); return; }
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    let pending = false;
    let refreshRequested = false;
    async function load() {
      clearTimeout(timer);
      if (controller.signal.aborted || AppState.currentState !== 'active') return;
      if (pending) { refreshRequested = true; return; }
      pending = true;
      let refreshMs = 60_000;
      try {
        const rows = await apiGet<TravelBooking[]>('/student/bookings/travel', controller.signal);
        if (!Array.isArray(rows)) throw new Error('Danh sách chuyến không hợp lệ.');
        if (!controller.signal.aborted) setSnapshot({account:profile.email,rows});
        if (rows.some(row=>row.executionStatus==='IN_PROGRESS')) refreshMs=15_000;
        else if (!rows.length) refreshMs=120_000;
      } catch {
        // Retain the last valid schedule on a temporary network failure.
      } finally {
        pending = false;
        if (!controller.signal.aborted && AppState.currentState==='active') {
          if (refreshRequested) { refreshRequested=false; void load(); }
          else timer=setTimeout(()=>void load(),refreshMs);
        }
      }
    }
    const subscription=AppState.addEventListener('change', state => {
      clearTimeout(timer);
      if(state==='active')void load();
    });
    const unsubscribe=subscribeTravelUpdates(()=>void load());
    void load();
    return()=>{controller.abort();clearTimeout(timer);subscription.remove();unsubscribe();};
  },[active,apiGet,profile.email]);
  return active && snapshot?.account===profile.email ? snapshot.rows : null;
}
