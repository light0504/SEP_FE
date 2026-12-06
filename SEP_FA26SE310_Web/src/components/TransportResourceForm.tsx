import {useState,type FormEvent} from 'react'
import type {AdminWrite} from '../services/apiClient'
import type {ApiRoute,StopInfo} from '../types/transport'
import Modal from './Modal'
import {todayVN} from '../utils/calendar'

export default function TransportResourceForm({kind,item,stops,write,onClose,onSaved,onBusy}:{kind:'routes'|'stops';item?:ApiRoute|StopInfo;stops:StopInfo[];write:AdminWrite;onClose:()=>void;onSaved:()=>void;onBusy:(busy:boolean)=>void}){
  const route=item&&'routeId' in item?item:undefined
  const stop=item&&'stopId' in item?item:undefined
  const [code,setCode]=useState(route?.routeCode??stop?.stopCode??'')
  const [name,setName]=useState(item?.name??'')
  const [address,setAddress]=useState(stop?.address??'')
  const [points,setPoints]=useState<string[]>(route?.stops.map(point=>String(point.stopId))??['',''])
  const [busy,setBusy]=useState(false),[error,setError]=useState('')
  const isRoute=kind==='routes',id=route?.routeId??stop?.stopId
  function move(index:number,direction:number){setPoints(old=>{const next=[...old];[next[index],next[index+direction]]=[next[index+direction],next[index]];return next})}
  async function submit(event:FormEvent){
    event.preventDefault();if(busy)return
    setBusy(true);onBusy(true);setError('')
    try{
      await write(id?'PUT':'POST','/admin/'+kind+(id?'/'+id:''),isRoute?{routeCode:code,name,stops:points.map(stopId=>({stopId:Number(stopId)}))}:{stopCode:code,name,address})
      onSaved()
    }catch(reason){setError(reason instanceof Error?reason.message:'Không thể lưu.')}
    finally{setBusy(false);onBusy(false)}
  }
  return <Modal title={(item?'Chỉnh sửa ':isRoute?'Tạo ':'Thêm ')+(isRoute?'tuyến xe':'điểm dừng')} busy={busy} onClose={onClose}>
    <form onSubmit={submit}><fieldset disabled={busy} className="operation-fields">
      <label>{isRoute?'Mã tuyến':'Mã điểm dừng'}<input required pattern="[A-Za-z0-9_-]+" maxLength={60} value={code} onChange={event=>setCode(event.target.value)}/></label>
      <label>{isRoute?'Tên tuyến':'Tên điểm dừng'}<input required maxLength={150} value={name} onChange={event=>setName(event.target.value)}/></label>
      {!isRoute?<label>Địa chỉ<input required maxLength={300} value={address} onChange={event=>setAddress(event.target.value)}/></label>:<>
        {points.map((point,index)=><div className="route-point" key={index}>
          <label>Điểm {index+1}<select required value={point} onChange={event=>setPoints(old=>old.map((value,i)=>i===index?event.target.value:value))}><option value="">Chọn điểm dừng</option>
            {stops.filter(stop=>String(stop.stopId)===point||!points.includes(String(stop.stopId))&&(stop.status!=='DELETED'||!!stop.effectiveFrom&&stop.effectiveFrom>todayVN())).map(stop=><option key={stop.stopId} value={stop.stopId}>{stop.name}</option>)}
          </select></label>
          <div className="point-actions"><button type="button" aria-label={'Đưa điểm '+(index+1)+' lên'} disabled={!index} onClick={()=>move(index,-1)}>↑</button><button type="button" aria-label={'Đưa điểm '+(index+1)+' xuống'} disabled={index===points.length-1} onClick={()=>move(index,1)}>↓</button><button type="button" aria-label={'Xóa điểm '+(index+1)} disabled={points.length<=2} onClick={()=>setPoints(old=>old.filter((_,i)=>i!==index))}>×</button></div>
        </div>)}
        <button type="button" className="secondary-button" disabled={points.length>=30||points.length>=stops.length} onClick={()=>setPoints(old=>[...old,''])}>Thêm điểm</button>
      </>}
    </fieldset>{error&&<p role="alert" className="operation-error">{error}</p>}
    <div className="modal-actions"><button type="button" className="secondary-button" disabled={busy} onClick={onClose}>Hủy</button><button type="submit" className="primary-button" disabled={busy}>{busy?'Đang lưu…':'Lưu'}</button></div></form>
  </Modal>
}
