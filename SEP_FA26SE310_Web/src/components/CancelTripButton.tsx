import { useState, type FormEvent } from 'react'
import type { ApiTrip, TripCancellationResult } from '../types/transport'
import type { AdminWrite } from '../services/apiClient'
import Modal from './Modal'
export default function CancelTripButton({trip,write,onUpdated,onBusy,disabled=false}:{trip:ApiTrip;write:AdminWrite;onUpdated:(trip:ApiTrip)=>void;onBusy:(busy:boolean)=>void;disabled?:boolean}){
 const [open,setOpen]=useState(false),[reason,setReason]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('')
 async function cancel(event:FormEvent){event.preventDefault();if(busy||!reason.trim())return;setBusy(true);onBusy(true);setError('')
  try{const result=await write<TripCancellationResult>('POST','/admin/trips/'+trip.tripId+'/cancel',{reason:reason.trim()});onUpdated({...trip,status:result.status});setOpen(false)}
  catch(e){setError(e instanceof Error?e.message:'Không thể hủy chuyến.')}finally{setBusy(false);onBusy(false)}
 }
 if(trip.status==='CANCELLED')return <p className="operation-error">Đã hủy</p>
 if(trip.executionStatus==='COMPLETED')return null
 return <><button type="button" className="secondary-button cancel-trip-button" disabled={busy||disabled} onClick={()=>{setOpen(true);setError('')}}>Hủy chuyến</button>{open&&<Modal title="Hủy chuyến?" busy={busy} onClose={()=>setOpen(false)}><form onSubmit={cancel}><p>Hủy các vé còn hiệu lực. Không tự chuyển khách sang xe khác.</p><label className="semester-reason">Lý do<textarea required maxLength={500} value={reason} disabled={busy} onChange={e=>setReason(e.target.value)} rows={3}/></label>{error&&<p role="alert" className="operation-error">{error}</p>}<div className="modal-actions"><button type="button" className="secondary-button" disabled={busy} onClick={()=>setOpen(false)}>Quay lại</button><button className="primary-button" disabled={busy||!reason.trim()}>{busy?'Đang hủy…':'Hủy chuyến'}</button></div></form></Modal>}</>
}