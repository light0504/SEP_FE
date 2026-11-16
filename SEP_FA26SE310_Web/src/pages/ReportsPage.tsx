import { useEffect, useRef, useState, type FormEvent } from 'react'
import type { AdminGet, AdminWrite } from '../services/apiClient'
import '../styles/crewReports.css'
import OperationalReports from '../components/reports/OperationalReports'

type Report = { reportId:number;tripId:number;tripCode:string;routeName:string;vehicle:string;reporter:string;reporterRole:string;category:string;priority:string;location:string;description:string;status:string;createdAt:string;resolution:string|null;resolvedBy:string|null;updatedAt:string|null }
const statuses:Record<string,string> = {OPEN:'Mới gửi',IN_REVIEW:'Đang xử lý',RESOLVED:'Đã xử lý'}
const categories:Record<string,string> = {VEHICLE:'Phương tiện',CAPACITY:'Sức chứa',DELAY:'Trễ giờ / tuyến đường',PASSENGER:'Hành khách',OTHER:'Khác'}
const priorities:Record<string,string> = {LOW:'Thấp',NORMAL:'Bình thường',URGENT:'Khẩn cấp'}
const timestamp=(v:string)=>new Date(v+'+07:00').toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'})

function IncidentReportsPage({request,write}:{request:AdminGet;write:AdminWrite}) {
 const [rows,setRows]=useState<Report[]>([]);const [filter,setFilter]=useState('OPEN');const [page,setPage]=useState(0)
 const [loading,setLoading]=useState(true);const [error,setError]=useState('');const [attempt,setAttempt]=useState(0)
 const [selected,setSelected]=useState<Report|null>(null);const [status,setStatus]=useState('OPEN');const [resolution,setResolution]=useState('')
 const [busy,setBusy]=useState(false);const [saveError,setSaveError]=useState('');const [notice,setNotice]=useState('');const saving=useRef(false)
 useEffect(()=>{
  const controller=new AbortController();setLoading(true);setError('');setRows([])
  request<Report[]>('/admin/reports?page='+page+'&size=20'+(filter?'&status='+filter:''),controller.signal)
   .then(items=>{if(!controller.signal.aborted)setRows(items)})
   .catch(reason=>{if(!controller.signal.aborted)setError(reason instanceof Error?reason.message:'Không thể tải báo cáo.')})
   .finally(()=>{if(!controller.signal.aborted)setLoading(false)})
  return()=>controller.abort()
 },[request,page,filter,attempt])
 function select(item:Report){setSelected(item);setStatus(item.status);setResolution(item.resolution||'');setSaveError('');setNotice('')}
 async function save(event:FormEvent){
  event.preventDefault();if(saving.current||!selected)return;saving.current=true;setBusy(true);setSaveError('');setNotice('')
  try{const updated=await write<Report>('PUT','/admin/reports/'+selected.reportId,{status,resolution:resolution.trim()});select(updated);setNotice('Đã lưu');setAttempt(v=>v+1)}
  catch(reason){setSaveError(reason instanceof Error?reason.message:'Không thể lưu.')}
  finally{saving.current=false;setBusy(false)}
 }
 if(selected)return <section className="panel crew-report-detail">
  <button className="secondary-button" disabled={busy} onClick={()=>{setSelected(null);setNotice('')}}>‹ Báo cáo</button>
  <div className="report-facts"><strong>{selected.routeName}</strong><span>{selected.vehicle} · {selected.tripCode}</span><span>{selected.reporter} · {selected.reporterRole==='DRIVER'?'Tài xế':'Người gửi'}</span><span>{timestamp(selected.createdAt)}</span><span>{categories[selected.category]} · {priorities[selected.priority]}</span>{selected.location&&<span>{selected.location}</span>}</div>
  <p className="report-description">{selected.description}</p>
  <form onSubmit={save}><fieldset disabled={busy} className="operation-fields"><label>Trạng thái<select value={status} onChange={e=>setStatus(e.target.value)}>{Object.entries(statuses).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label><label>Kết quả xử lý{status==='RESOLVED'?' *':''}<textarea required={status==='RESOLVED'} maxLength={500} value={resolution} onChange={e=>setResolution(e.target.value)} rows={4}/></label></fieldset>
   {selected.updatedAt&&<p className="report-audit">{selected.resolvedBy} · {timestamp(selected.updatedAt)}</p>}
   {saveError&&<p role="alert" className="operation-error">{saveError}</p>}{notice&&<p role="status" className="operation-notice">{notice}</p>}
   <div className="modal-actions"><button className="primary-button" disabled={busy||(status==='RESOLVED'&&!resolution.trim())}>{busy?'Đang lưu…':'Lưu'}</button></div>
  </form>
 </section>
 return <>
  <div className="operation-toolbar"><label className="report-filter">Trạng thái<select value={filter} disabled={loading} onChange={e=>{setFilter(e.target.value);setPage(0)}}><option value="">Tất cả</option>{Object.entries(statuses).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label><button className="secondary-button" disabled={loading} onClick={()=>setAttempt(v=>v+1)}>Tải lại</button></div>
  {error?<p role="alert" className="operation-error">{error}</p>:null}
  <section className="panel">{loading?<p className="users-message" role="status">Đang tải…</p>:error?null:!rows.length?<p className="users-message">Chưa có báo cáo.</p>:<div className="table-scroll"><table className="crew-reports-table"><thead><tr><th>Chuyến xe</th><th>Người gửi</th><th>Sự cố</th><th>Trạng thái</th><th/></tr></thead><tbody>{rows.map(item=><tr key={item.reportId}><td><strong>{item.routeName}</strong><small>{item.vehicle} · {timestamp(item.createdAt)}</small></td><td>{item.reporter}<small>{item.reporterRole==='DRIVER'?'Tài xế':'Người gửi'}</small></td><td>{categories[item.category]}<small className={item.priority==='URGENT'?'operation-error':''}>{priorities[item.priority]}</small></td><td>{statuses[item.status]}</td><td><button className="secondary-button" aria-label={'Xem báo cáo '+item.reportId} onClick={()=>select(item)}>Chi tiết</button></td></tr>)}</tbody></table></div>}</section>
  <div className="report-pagination"><button className="secondary-button" disabled={loading||page===0} onClick={()=>setPage(v=>v-1)}>Trước</button><span>Trang {page+1}</span><button className="secondary-button" disabled={loading||!!error||rows.length<20} onClick={()=>setPage(v=>v+1)}>Sau</button></div>
 </>
}


export default function ReportsPage({ request, write }: { request: AdminGet; write: AdminWrite }) {
 const [view, setView] = useState<'statistics' | 'incidents'>('statistics')
 return <>
  <div className="report-workspace-tabs" aria-label="Loại báo cáo">
   <button type="button" aria-pressed={view === 'statistics'} onClick={() => setView('statistics')}>Thống kê</button>
   <button type="button" aria-pressed={view === 'incidents'} onClick={() => setView('incidents')}>Sự cố</button>
  </div>
  {view === 'statistics' ? <OperationalReports /> : <IncidentReportsPage request={request} write={write} />}
 </>
}