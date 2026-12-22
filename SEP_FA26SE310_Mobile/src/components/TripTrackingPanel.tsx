import React, { useEffect, useState } from 'react';
import { AppState, StyleSheet, Text, View } from 'react-native';
import { useAppContext } from '../context/AppContext';
import { useSchedulePalette } from './ScheduleControls';
import type { PassengerEta } from '../types/tracking';
import { ApiError } from '../services/apiClient';

const REFRESH_MS = 30_000;

export function TripTrackingPanel({bookingId}: {bookingId: number}) {
  const {apiGet}=useAppContext();
  const palette=useSchedulePalette();
  const [eta,setEta]=useState<PassengerEta|null>(null);

  useEffect(()=>{
    const controller=new AbortController();
    let timer: ReturnType<typeof setTimeout>|undefined;
    let loading=false;
    let finished=false;
    setEta(null);
    async function load(){
      if(controller.signal.aborted||loading||finished||AppState.currentState!=='active')return;
      loading=true;
      try{
        const result=await apiGet<PassengerEta>('/student/bookings/'+bookingId+'/eta',controller.signal);
        if(controller.signal.aborted)return;
        setEta(result);
        finished=result.status==='FINISHED';
      }catch(error){
        if(!controller.signal.aborted){
          setEta(null);
          if(error instanceof ApiError&&[403,404,410].includes(error.status))finished=true;
        }
      }finally{
        loading=false;
        if(!controller.signal.aborted&&!finished&&AppState.currentState==='active'){
          clearTimeout(timer);
          timer=setTimeout(()=>void load(),REFRESH_MS);
        }
      }
    }
    const subscription=AppState.addEventListener('change',state=>{
      clearTimeout(timer);
      if(state==='active')void load();
    });
    void load();
    return()=>{controller.abort();clearTimeout(timer);subscription.remove();};
  },[apiGet,bookingId]);

  if(eta?.status==='FINISHED')return null;
  const arrival=eta?.arrivalAt?new Date(eta.arrivalAt):null;
  const time=eta?.status==='ARRIVED'?'Đã đến bến':
    eta?.status==='ESTIMATED'&&arrival&&Number.isFinite(arrival.getTime())
      ?arrival.toLocaleTimeString('vi-VN',{hour:'2-digit',minute:'2-digit',timeZone:'Asia/Ho_Chi_Minh'}):'—';

  return <View style={styles.row}>
    <Text style={[styles.label,{color:palette.muted}]}>Dự kiến đến{eta?.stopName?' · '+eta.stopName:''}</Text>
    <Text style={[styles.time,{color:palette.text}]}>{time}</Text>
  </View>;
}

const styles=StyleSheet.create({
  row:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:12,paddingVertical:8},
  label:{fontSize:13,flex:1},
  time:{fontSize:14,fontWeight:'700',flexShrink:0},
});
