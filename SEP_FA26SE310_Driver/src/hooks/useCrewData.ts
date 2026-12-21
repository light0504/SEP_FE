import { mergeCrewData } from '../services/crewMerge';
export { mergeCrewData } from '../services/crewMerge';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { useAppContext } from '../context/AppContext';

export function useCrewData<T>(path: string, liveTripId?: number) {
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
 // Poll only the small trip version. Load the full manifest only when it changes.
 useEffect(()=>{
  if(liveTripId===undefined)return;
  const controller=new AbortController();let timer:ReturnType<typeof setTimeout>;let known:string|undefined;
  async function poll(){
   try{
    if(AppState.currentState!=='active'||busyRef.current)return;
    const before=version.current;
    const status=await apiGet<{version:string}>('/staff/trips/'+liveTripId+'/status',controller.signal);
    if(controller.signal.aborted||busyRef.current||before!==version.current)return;
    if(typeof status.version!=='string')throw new Error('Không thể đồng bộ trạng thái chuyến.');
    if(status.version===known){setError('');return;}
    const detail=await apiGet<T>(path,controller.signal);
    if(controller.signal.aborted||busyRef.current||before!==version.current)return;
    version.current++;setData(detail);setLoading(false);setError('');known=status.version;
   }catch(reason){if(!controller.signal.aborted&&!busyRef.current)setError(reason instanceof Error?reason.message:'Không thể đồng bộ chuyến.');}
   finally{if(!controller.signal.aborted)timer=setTimeout(poll,3000);}
  }
  timer=setTimeout(poll,3000);return()=>{controller.abort();clearTimeout(timer);};
 },[apiGet,path,liveTripId]);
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
