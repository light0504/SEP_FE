import React, { useEffect, useState } from 'react';
import { AppState, StyleSheet, Text, View } from 'react-native';
import { useAppContext } from '../context/AppContext';
import { useSchedulePalette } from './ScheduleControls';
import type { PassengerEta } from '../types/tracking';
import { ApiError, type AuthenticatedGet } from '../services/apiClient';

const REFRESH_MS = 30_000;

type EtaEntry = { result?: PassengerEta; expiresAt: number; pending?: Promise<PassengerEta> };
const caches = new WeakMap<AuthenticatedGet, Map<string,EtaEntry>>();
function getCachedEta(request:AuthenticatedGet,key:string,bookingId:number) {
  let cache=caches.get(request);
  if(!cache){cache=new Map();caches.set(request,cache);}
  const existing=cache.get(key);
  if(existing?.pending)return existing.pending;
  if(existing?.result&&existing.expiresAt>Date.now())return Promise.resolve(existing.result);
  if(cache.size>=64)for(const [id,entry] of cache)if(!entry.pending&&entry.expiresAt<=Date.now())cache.delete(id);
  const entry:EtaEntry={expiresAt:0};
  const pending=request<PassengerEta>('/student/bookings/'+bookingId+'/eta').then(result=>{
    entry.result=result;entry.expiresAt=Date.now()+REFRESH_MS;
    return result;
  }).finally(()=>{entry.pending=undefined;});
  entry.pending=pending;cache.set(key,entry);
  return pending;
}

export function TripTrackingPanel({bookingId,phase}: {bookingId: number;phase?:string}) {
  const {apiGet,profile}=useAppContext();
  const cacheKey=profile.email+":"+bookingId+":"+(phase??"");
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
        const result=await getCachedEta(apiGet,cacheKey,bookingId);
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
  },[apiGet,bookingId,cacheKey]);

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
