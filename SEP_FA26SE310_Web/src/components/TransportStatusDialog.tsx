import {useEffect,useState,type FormEvent} from 'react'
import {ApiError,type AdminGet,type AdminWrite} from '../services/apiClient'
import type {TransportImpact,TransportStatus} from '../types/transport'
import {todayVN} from '../utils/calendar'
import Modal from './Modal'
import TransportImpactList from './TransportImpactList'

export interface TransportTarget {kind:'routes'|'stops';id:number;name:string;status:TransportStatus}
export default function TransportStatusDialog({target,request,write,onClose,onSaved,onBusy}:{target:TransportTarget;request:AdminGet;write:AdminWrite;onClose:()=>void;onSaved:()=>void;onBusy:(busy:boolean)=>void}){
  const [from,setFrom]=useState(todayVN()),[busy,setBusy]=useState(false),[error,setError]=useState('')
  const [preview,setPreview]=useState<{date:string;impact:TransportImpact}|null>(null)
  const [confirmed,setConfirmed]=useState(false),[attempt,setAttempt]=useState(0)
  const active=target.status==='ACTIVE',label=active?'Hoạt động':target.status==='PAUSED'?'Tạm dừng':'Xóa'
  const impact=preview?.date===from?preview.impact:null
  useEffect(()=>{
    setPreview(null);setConfirmed(false)
    if(active||!from||from<todayVN())return
    const controller=new AbortController()
    request<TransportImpact>('/admin/'+target.kind+'/'+target.id+'/impact?effectiveFrom='+from,controller.signal)
      .then(impact=>{if(!controller.signal.aborted)setPreview({date:from,impact})})
      .catch(reason=>{if(!controller.signal.aborted)setError(reason instanceof Error?reason.message:'Không tải được số chuyến.')})
    return()=>controller.abort()
  },[request,target.kind,target.id,active,from,attempt])
  async function submit(event:FormEvent){
    event.preventDefault();if(busy||!active&&(!impact||impact.runningTrips>0||!confirmed))return
    setBusy(true);onBusy(true);setError('')
    try{await write('PUT','/admin/'+target.kind+'/'+target.id+'/status?compact=true',{status:target.status,effectiveFrom:active?null:from,expectedTripIds:active?undefined:impact?.affectedTrips.map(trip=>trip.tripId)});onSaved()}
    catch(reason){setError(reason instanceof Error?reason.message:'Không thể cập nhật.');if(reason instanceof ApiError&&reason.status===409){setConfirmed(false);setAttempt(value=>value+1)}}
    finally{setBusy(false);onBusy(false)}
  }
  return <Modal title={label+' '+target.name} busy={busy} onClose={onClose} size={active?'default':'wide'}><form onSubmit={submit}>
    {!active?<><label className="resource-date">Ngày bắt đầu<input type="date" required min={todayVN()} value={from} disabled={busy} onChange={event=>{setFrom(event.target.value);setError('');setConfirmed(false)}}/></label>
      {impact?<TransportImpactList key={from+':'+attempt} trips={impact.affectedTrips} busy={busy}/>:!error&&<p role="status">Đang kiểm tra…</p>}
      {!!impact?.runningTrips&&<p role="alert" className="operation-error">Có {impact.runningTrips} chuyến đang chạy. Chọn ngày khác.</p>}
      {impact&&<label className="resource-confirm"><input type="checkbox" checked={confirmed} disabled={busy||impact.runningTrips>0} onChange={event=>{setConfirmed(event.target.checked);setError('')}}/>{impact.affectedTrips.length?'Xác nhận hủy các chuyến trong danh sách.':'Xác nhận '+label.toLowerCase()+' '+(target.kind==='routes'?'tuyến xe.':'điểm dừng.')}</label>}
    </>:<p>Chuyến đã hủy sẽ giữ nguyên trạng thái.</p>}
    {error&&<p role="alert" className="operation-error">{error}</p>}
    <div className="modal-actions"><button type="button" className="secondary-button" disabled={busy} onClick={onClose}>Hủy</button><button type="submit" className={target.status==='DELETED'?'resource-delete-button':'primary-button'} disabled={busy||!active&&(!impact||impact.runningTrips>0||!confirmed)}>{busy?'Đang lưu…':'Xác nhận '+label.toLowerCase()}</button></div>
  </form></Modal>
}
