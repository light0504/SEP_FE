import {useEffect,useState,type FormEvent} from 'react'
import type {AdminGet,AdminWrite} from '../services/apiClient'
import type {AcademicSettings} from '../utils/academicCalendar'
import Modal from './Modal'
import TripNotice from './TripNotice'
import '../styles/academicCalendar.css'

export default function AcademicSettingsDialog({request,write,onClose}:{request:AdminGet;write:AdminWrite;onClose:()=>void}) {
 const [settings,setSettings]=useState<AcademicSettings|null>(null)
 const [buffer,setBuffer]=useState('15'),[busy,setBusy]=useState(false),[error,setError]=useState(''),[attempt,setAttempt]=useState(0)
 useEffect(()=>{const c=new AbortController();setError('');request<AcademicSettings>('/admin/academic-calendar',c.signal).then(data=>{if(!c.signal.aborted){setSettings(data);setBuffer(String(data.arrivalBufferMinutes))}}).catch(e=>{if(!c.signal.aborted)setError(e instanceof Error?e.message:'Không tải được cấu hình.')});return()=>c.abort()},[request,attempt])
 async function save(e:FormEvent){e.preventDefault();if(busy||!settings)return;setBusy(true);setError('');try{await write('PUT','/admin/academic-calendar',{arrivalBufferMinutes:Number(buffer)});onClose()}catch(e){setError(e instanceof Error?e.message:'Không lưu được cấu hình.')}finally{setBusy(false)}}
 return <Modal title="Cấu hình giờ xe" busy={busy} onClose={onClose}><form onSubmit={save} className="academic-settings"><fieldset disabled={busy||!settings} className="operation-fields"><label>Đến trường trước giờ học (phút)<input type="number" required min={0} max={180} value={buffer} onChange={e=>setBuffer(e.target.value)}/></label>
 {settings&&[ ['12 tuần đầu',settings.firstTwelveWeeks],['Từ tuần 13',settings.pairedSlots] ].map(([name,slots])=><section key={String(name)}><h3>{String(name)}</h3><div className="table-scroll"><table><thead><tr><th>Slot</th><th>Bắt đầu học</th><th>Kết thúc học</th></tr></thead><tbody>{(slots as AcademicSettings['pairedSlots']).map(s=><tr key={s.slot}><td>{s.label}</td><td>{s.startsAt.slice(0,5)}</td><td>{s.endsAt.slice(0,5)}</td></tr>)}</tbody></table></div></section>)}
 </fieldset>{error&&<TripNotice message={error} onClose={()=>setError('')}/>}<div className="modal-actions">{!settings&&<button type="button" className="secondary-button" onClick={()=>setAttempt(v=>v+1)}>Tải lại</button>}<button type="button" className="secondary-button" disabled={busy} onClick={onClose}>Đóng</button><button className="primary-button" disabled={busy||!settings}>{busy?'Đang lưu…':'Lưu'}</button></div></form></Modal>
}
