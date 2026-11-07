import { useRef,useState,type FormEvent } from 'react'
import type { AdminWrite } from '../services/apiClient'
import type { PriorityImportResult } from '../types/bookingPriority'
export default function PriorityImportForm({write,onBusy,onImported,onClose}:{write:AdminWrite;onBusy:(value:boolean)=>void;onImported:()=>void;onClose:()=>void}){
 const [file,setFile]=useState<File|null>(null);const [busy,setBusy]=useState(false);const pending=useRef(false)
 const [error,setError]=useState('');const [result,setResult]=useState<PriorityImportResult|null>(null)
 async function submit(event:FormEvent){event.preventDefault();if(pending.current||!file)return
  if(!/\.(xlsx|xls)$/i.test(file.name)||file.size<1||file.size>2*1024*1024){setError('Chọn Excel .xlsx/.xls, tối đa 2 MB.');return}
  pending.current=true;setBusy(true);onBusy(true);setError('')
  try{const body=new FormData();body.append('file',file);setResult(await write<PriorityImportResult>('POST','/admin/booking-priority/import',body));onImported()}
  catch(reason){setError(reason instanceof Error?reason.message:'Không thể nhập danh sách ưu tiên.')}
  finally{pending.current=false;setBusy(false);onBusy(false)}
 }
 return result?<div><p role="status" className="email-import-summary">Thêm {result.imported} · Cập nhật {result.updated} · Bỏ qua {result.skipped} · Lỗi {result.failed} / {result.totalRows} dòng</p>
  {!!result.errors.length&&<div className="table-scroll email-import-errors"><table><thead><tr><th>Dòng</th><th>Email</th><th>Lỗi</th></tr></thead><tbody>{result.errors.map(row=><tr key={row.row}><td>{row.row}</td><td>{row.email||'—'}</td><td>{row.message}</td></tr>)}</tbody></table></div>}
  <div className="modal-actions"><button className="secondary-button" onClick={()=>{setResult(null);setFile(null)}}>Nhập tệp khác</button><button className="primary-button" onClick={onClose}>Đóng</button></div>
 </div>:<form onSubmit={submit}><fieldset className="operation-fields" disabled={busy}><label>Tệp Excel<input type="file" required accept=".xlsx,.xls" onChange={e=>setFile(e.target.files?.[0]||null)}/></label><p className="email-import-limit">Email · Nhóm (STAFF / STUDENT)<br/>Tối đa 2 MB / 2.000 dòng · Ghi đè nhóm của email đã có</p></fieldset>
  {error&&<p role="alert" className="operation-error">{error}</p>}<div className="modal-actions"><button type="button" className="secondary-button" disabled={busy} onClick={onClose}>Hủy</button><button className="primary-button" disabled={busy||!file}>{busy?'Đang nhập…':'Nhập danh sách'}</button></div></form>
}

