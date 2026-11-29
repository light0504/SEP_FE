import { useState, type FormEvent } from 'react'
import type { AdminWrite } from '../services/apiClient'
import { useSemester, type Semester } from '../context/SemesterContext'
import { dateLabel, todayVN } from '../utils/calendar'
import Modal from '../components/Modal'
import AcademicSettingsDialog from '../components/AcademicSettingsDialog'
function defaults(term: Semester['term'],year: number){
 const month=term==='SPRING'?1:term==='SUMMER'?5:9
 return {term,year,startDate:year+'-'+String(month).padStart(2,'0')+'-01',endDate:year+'-'+String(month+3).padStart(2,'0')+'-'+(month===1?'30':'31')}
}
function initial(){
 const date=todayVN(),year=Number(date.slice(0,4)),month=Number(date.slice(5,7))
 return defaults(month>=9?'SPRING':month>=5?'SUMMER':'SPRING',year+(month>=9?1:0))
}
export default function SemestersPage({write}:{write:AdminWrite}){
 const {semesters,reload,loading,error,select,request}=useSemester()
 const [scheduleOpen,setScheduleOpen]=useState(false)
 const [editing,setEditing]=useState<number|'new'|null>(null)
 const [draft,setDraft]=useState(initial)
 const [busy,setBusy]=useState(false),[saveError,setSaveError]=useState('')
 function open(item?:Semester){setEditing(item?.semesterId??'new');setDraft(item?{term:item.term,year:item.year,startDate:item.startDate,endDate:item.endDate}:initial());setSaveError('')}
 async function save(event:FormEvent){event.preventDefault();if(busy)return;setBusy(true);setSaveError('')
  try{const saved=await write<Semester>(editing==='new'?'POST':'PUT',editing==='new'?'/admin/semesters':'/admin/semesters/'+editing,draft);setEditing(null);reload();select(String(saved.semesterId))}
  catch(reason){setSaveError(reason instanceof Error?reason.message:'Không thể lưu học kỳ.')}finally{setBusy(false)}
 }
 return <>
  {scheduleOpen&&<AcademicSettingsDialog request={request} write={write} onClose={()=>setScheduleOpen(false)}/>}
  <div className="operation-toolbar"><button className="secondary-button" disabled={loading} onClick={reload}>Tải lại</button><button className="secondary-button" onClick={()=>setScheduleOpen(true)}>Cấu hình giờ xe</button><button className="primary-button" onClick={()=>open()}>Tạo học kỳ</button></div>
  {error&&<p role="alert" className="operation-error">{error}</p>}
  <section className="panel semester-table"><div className="table-scroll"><table><thead><tr><th>Học kỳ</th><th>Bắt đầu</th><th>Kết thúc</th><th/></tr></thead><tbody>{semesters.map(item=><tr key={item.semesterId}><td>{item.name}</td><td>{dateLabel(item.startDate)}</td><td>{dateLabel(item.endDate)}</td><td><button className="secondary-button" onClick={()=>open(item)}>Chỉnh sửa</button></td></tr>)}</tbody></table></div>{!loading&&!semesters.length&&<p className="users-message">Chưa có học kỳ.</p>}</section>
  {editing!==null&&<Modal title={editing==='new'?'Tạo học kỳ':'Chỉnh sửa học kỳ'} busy={busy} onClose={()=>setEditing(null)}><form onSubmit={save}><fieldset disabled={busy} className="operation-fields">
   <label>Học kỳ<select value={draft.term} onChange={event=>setDraft(defaults(event.target.value as Semester['term'],draft.year))}><option value="SPRING">Spring</option><option value="SUMMER">Summer</option><option value="FALL">Fall</option></select></label>
   <label>Năm<input type="number" min={2000} max={9998} required value={draft.year} onChange={event=>setDraft(defaults(draft.term,Number(event.target.value)))}/></label>
   <div className="form-row"><label>Bắt đầu<input type="date" required value={draft.startDate} onChange={event=>setDraft({...draft,startDate:event.target.value})}/></label><label>Kết thúc<input type="date" required min={draft.startDate} value={draft.endDate} onChange={event=>setDraft({...draft,endDate:event.target.value})}/></label></div>
  </fieldset>{saveError&&<p role="alert" className="operation-error">{saveError}</p>}<div className="modal-actions"><button className="secondary-button" type="button" disabled={busy} onClick={()=>setEditing(null)}>Đóng</button><button className="primary-button" disabled={busy}>{busy?'Đang lưu…':'Lưu'}</button></div></form></Modal>}
 </>
}