import {useEffect,useRef,useState,type FormEvent} from 'react'
import type {AdminGet,AdminWrite,AdminDownload} from '../services/apiClient'
import {priorityLabels,type PriorityPage,type PriorityEntry} from '../types/bookingPriority'
import PriorityImportForm from './PriorityImportForm'
import Modal from './Modal'
import '../styles/bookingOpening.css'
export default function BookingPriorityPanel({request,write,download}:{request:AdminGet;write:AdminWrite;download:AdminDownload}){
 const [data,setData]=useState<PriorityPage|null>(null);const [loading,setLoading]=useState(true);const [page,setPage]=useState(0);const [attempt,setAttempt]=useState(0)
 const [error,setError]=useState('');const [notice,setNotice]=useState('');const [email,setEmail]=useState('');const [group,setGroup]=useState<'STAFF'|'STUDENT'>('STAFF')
 const [busy,setBusy]=useState(false);const pending=useRef(false);const [importing,setImporting]=useState(false);const [importBusy,setImportBusy]=useState(false)
 const [downloading,setDownloading]=useState(false);const downloadRequest=useRef<AbortController|null>(null);const input=useRef<HTMLInputElement>(null)
 useEffect(()=>()=>downloadRequest.current?.abort(),[])
 useEffect(()=>{const controller=new AbortController();setLoading(true);setError('');setData(null)
  request<PriorityPage>('/admin/booking-priority?page='+page+'&size=20',controller.signal).then(value=>{if(!controller.signal.aborted){if(page>0&&page>=value.page.totalPages)setPage(Math.max(0,value.page.totalPages-1));else setData(value)}})
   .catch(reason=>{if(!controller.signal.aborted)setError(reason instanceof Error?reason.message:'Không thể tải danh sách ưu tiên.')}).finally(()=>{if(!controller.signal.aborted)setLoading(false)})
  return()=>controller.abort()
 },[request,page,attempt])
 async function save(event:FormEvent){event.preventDefault();if(pending.current)return;pending.current=true;setBusy(true);setError('');setNotice('')
  try{await write('POST','/admin/booking-priority',{email:email.trim(),group});setEmail('');setNotice('Đã lưu ưu tiên');setPage(0);setAttempt(v=>v+1)}catch(reason){setError(reason instanceof Error?reason.message:'Không thể lưu.')}
  finally{pending.current=false;setBusy(false)}
 }
 async function remove(item:PriorityEntry){if(pending.current||!window.confirm('Bỏ ưu tiên '+item.email+'? Giờ mở chuyển về nhóm còn lại.'))return
  pending.current=true;setBusy(true);setError('');setNotice('')
  try{await write('PUT','/admin/booking-priority/remove',{email:item.email});setNotice('Đã bỏ ưu tiên');setAttempt(v=>v+1)}catch(reason){setError(reason instanceof Error?reason.message:'Không thể cập nhật.')}
  finally{pending.current=false;setBusy(false)}
 }
 async function template(){if(downloadRequest.current)return;const controller=new AbortController();downloadRequest.current=controller;setDownloading(true);setError('')
  try{const blob=await download('/admin/booking-priority/template',controller.signal);if(controller.signal.aborted)return;const url=URL.createObjectURL(blob);const link=document.createElement('a');link.href=url;link.download='fbus-priority-template.xlsx';document.body.appendChild(link);link.click();link.remove();window.setTimeout(()=>URL.revokeObjectURL(url),1000)}catch(reason){if(!controller.signal.aborted)setError(reason instanceof Error?reason.message:'Không thể tải mẫu.')}
  finally{downloadRequest.current=null;if(!controller.signal.aborted)setDownloading(false)}
 }
 return <section className="panel table-panel users-panel">
  <div className="panel-heading users-heading"><h2>Ưu tiên đặt chỗ</h2><div className="users-actions"><button className="secondary-button" disabled={loading||busy||importBusy} onClick={()=>setAttempt(v=>v+1)}>Tải lại</button><button className="secondary-button" disabled={downloading} onClick={()=>void template()}>{downloading?'Đang tải…':'Tải mẫu Excel'}</button><button className="primary-button" disabled={busy||importBusy} onClick={()=>setImporting(true)}>Nhập Excel</button></div></div>
  <form className="priority-entry-form" onSubmit={save}><fieldset disabled={busy||importBusy}><label>Email<input ref={input} type="email" required maxLength={254} value={email} onChange={e=>setEmail(e.target.value)}/></label><label>Nhóm ưu tiên<select value={group} onChange={e=>setGroup(e.target.value as 'STAFF'|'STUDENT')}><option value="STAFF">Giảng viên / nhân viên</option><option value="STUDENT">Sinh viên ưu tiên</option></select></label><button className="primary-button">{busy?'Đang lưu…':'Lưu ưu tiên'}</button></fieldset><p className="email-import-limit">Email ngoài danh sách thuộc nhóm còn lại. Danh sách này không cấp quyền đăng nhập.</p></form>
  {notice&&<p className="operation-notice priority-notice" role="status">{notice}</p>}{error&&<p role="alert" className="operation-error">{error}</p>}
  {loading?<p className="users-message" role="status">Đang tải…</p>:!data&&error?null:<div className="table-scroll"><table className="users-table"><thead><tr><th>Email</th><th>Họ tên</th><th>Nhóm ưu tiên</th><th/></tr></thead><tbody>{data?.content.length?data.content.map(item=><tr key={item.email}><td>{item.email}</td><td>{item.fullName||'Chưa có tài khoản'}</td><td>{priorityLabels[item.group]}</td><td><div className="users-actions"><button className="secondary-button" disabled={busy||importBusy} onClick={()=>{setEmail(item.email);setGroup(item.group);input.current?.focus()}}>Sửa</button><button className="secondary-button" disabled={busy||importBusy} onClick={()=>void remove(item)}>Bỏ ưu tiên</button></div></td></tr>):<tr><td colSpan={4} className="empty-state">Chưa có email ưu tiên.</td></tr>}</tbody></table></div>}
  <div className="users-pagination"><span>{data?.page.totalElements??0} email</span><div><button className="secondary-button" disabled={loading||busy||page===0} onClick={()=>setPage(v=>v-1)}>Trước</button><span>Trang {data?.page.totalPages?page+1:0} / {data?.page.totalPages??0}</span><button className="secondary-button" disabled={loading||busy||!data||page+1>=data.page.totalPages} onClick={()=>setPage(v=>v+1)}>Sau</button></div></div>
  {importing?<Modal title="Nhập danh sách ưu tiên" busy={importBusy} onClose={()=>setImporting(false)}><PriorityImportForm write={write} onBusy={setImportBusy} onClose={()=>setImporting(false)} onImported={()=>{setPage(0);setAttempt(v=>v+1)}}/></Modal>:null}
 </section>
}

