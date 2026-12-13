import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { useAppContext } from '../context/AppContext';

export function useCrewData<T>(path: string) {
 const { apiGet, apiPut } = useAppContext();
 const [data,setData]=useState<T | null>(null); const [loading,setLoading]=useState(true);
 const [error,setError]=useState(''); const [actionError,setActionError]=useState(''); const [busy,setBusy]=useState(false);
 const [attempt,setAttempt]=useState(0); const busyRef=useRef(false); const mounted=useRef(true); const version=useRef(0);
 useEffect(()=>{ mounted.current=true;return()=>{mounted.current=false;version.current++;}; },[]);
 const reload=useCallback(()=>{apiGet.invalidateCache?.(path);setActionError('');setAttempt(n=>n+1);},[apiGet,path]);
 useEffect(()=>{ const listener=AppState.addEventListener('change',state=>{if(state==='active'&&!busyRef.current)setAttempt(n=>n+1);});return()=>listener.remove(); },[]);
 useEffect(()=>{
  if(busyRef.current)return;
  const controller=new AbortController(); const current=++version.current;
  setLoading(true);setError('');
  apiGet<T>(path,controller.signal).then(value=>{if(!controller.signal.aborted&&current===version.current)setData(value);})
   .catch(reason=>{if(!controller.signal.aborted&&current===version.current)setError(reason instanceof Error?reason.message:'Không thể tải dữ liệu.');})
   .finally(()=>{if(!controller.signal.aborted&&current===version.current)setLoading(false);});
  return()=>controller.abort();
 },[apiGet,path,attempt]);
 const write=async(url:string,body:unknown)=>{
  if(busyRef.current)return;
  busyRef.current=true;version.current++;setLoading(false);setBusy(true);setError('');setActionError('');
  try{const value=await apiPut<T>(url,body);const merged=mergeCrewData(data,value);if(mounted.current)setData(merged);return merged;}
  catch(reason){if(mounted.current){setActionError(reason instanceof Error?reason.message:'Không thể cập nhật.');setAttempt(n=>n+1);}}
  finally{busyRef.current=false;if(mounted.current)setBusy(false);}
 };
 const replace=useCallback((value:T)=>{version.current++;setData(current=>mergeCrewData(current,value));setLoading(false);setError('');setActionError('');},[]);
 return {data,loading,error:actionError||error,busy,reload,write,replace};
}


export function mergeCrewData<T>(current:T|null, update:T):T {
 const patch=update as unknown as {patch?:boolean;trip?:object;passengers?:{bookingId:number}[]};
 if(!current||!patch.patch)return update;
 const old=current as unknown as {trip:object;passengers:{bookingId:number}[]};
 const passengers=patch.passengers?old.passengers.map(p=>patch.passengers!.find(v=>v.bookingId===p.bookingId)||p).concat(patch.passengers.filter(p=>!old.passengers.some(v=>v.bookingId===p.bookingId))):old.passengers;
 return {...current,...update,trip:{...old.trip,...patch.trip},passengers} as T;
}
