import {useEffect,useState} from 'react';
import {useAppContext} from '../context/AppContext';
import type {SchoolDay,SchoolSlot} from '../utils/academicCalendar';

export function useAcademicSlots(date:string) {
 const {apiGet,authSession}=useAppContext();
 const [day,setDay]=useState<SchoolDay|null>(null),[error,setError]=useState(''),[loading,setLoading]=useState(false),[attempt,setAttempt]=useState(0);
 useEffect(()=>{
  setDay(null);setError('');
  if(!date||!authSession){setLoading(false);return;}
  const c=new AbortController();setLoading(true);
  apiGet<SchoolDay>('/academic-calendar?date='+encodeURIComponent(date),c.signal).then(data=>{if(!c.signal.aborted)setDay(data)}).catch(e=>{if(!c.signal.aborted)setError(e instanceof Error?e.message:'Không tải được lịch học.')}).finally(()=>{if(!c.signal.aborted)setLoading(false)});
  return()=>c.abort();
 },[apiGet,authSession,date,attempt]);
 const demo:SchoolSlot[]=[1,2,3,4,5,6].map(slot=>({slot,label:'Slot '+slot,startsAt:'',endsAt:'',lessonSlots:[slot]}));
 return {slots:!authSession?demo:day?.date===date?day.slots:[],loading:loading||!!authSession&&!!date&&!day&&!error,error,retry:()=>setAttempt(v=>v+1)};
}
