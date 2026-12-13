import { useEffect, useState } from 'react';
import { useAppContext } from '../context/AppContext';
interface Frame { qrCode: string; validFrom: string; expiresAt: string }
interface Batch { serverTime: string; frames: Frame[] }
export function useRotatingQr(path: string, active: boolean, attempt: number) {
 const {apiPost}=useAppContext();const [ticket,setTicket]=useState<Frame|null>(null);const [seconds,setSeconds]=useState(0);const [loading,setLoading]=useState(active);const [error,setError]=useState('');
 useEffect(()=>{
  setTicket(null);setSeconds(0);setError('');setLoading(active);if(!active)return;
  const controller=new AbortController();let frames:Frame[]=[];let offset=0;let fetching=false;let retryAt=0;
  const fetchFrames=async()=>{
   if(fetching)return;fetching=true;
   try{const batch=await apiPost<Batch>(path,{},controller.signal);if(controller.signal.aborted)return;
    if(!batch.frames?.length||!Number.isFinite(Date.parse(batch.serverTime)))throw new Error('Không tải được QR.');
    offset=Date.parse(batch.serverTime)-performance.now();frames=batch.frames;setError('');retryAt=performance.now()+5000;
   }catch(e){if(!controller.signal.aborted){retryAt=performance.now()+5000;if(!frames.some(f=>Date.parse(f.expiresAt)>performance.now()+offset))setError(e instanceof Error?e.message:'Không tải được QR.');}}
   finally{fetching=false;if(!controller.signal.aborted)setLoading(false);}
  };
  const tick=()=>{if(controller.signal.aborted)return;const now=performance.now()+offset;
   const frame=frames.find(f=>Date.parse(f.validFrom)<=now&&Date.parse(f.expiresAt)>now)||null;
   setTicket(old=>old?.qrCode===frame?.qrCode?old:frame);setSeconds(frame?Math.max(0,Math.ceil((Date.parse(frame.expiresAt)-now)/1000)):0);
   if((!frames.length||Date.parse(frames[frames.length-1].expiresAt)-now<60000)&&performance.now()>=retryAt)void fetchFrames();
  };
  void fetchFrames();const timer=setInterval(tick,200);return()=>{controller.abort();clearInterval(timer);};
 },[apiPost,path,active,attempt]);return {ticket,seconds,loading,error};
}
