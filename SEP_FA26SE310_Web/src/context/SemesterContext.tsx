import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import type { AdminGet } from '../services/apiClient'
import { todayVN } from '../utils/calendar'
export interface CalendarPeriod { phase:'FIRST_12_WEEKS'|'PAIRED_SLOTS';startDate:string;endDate:string }
export interface Semester { semesterId: number; term: 'SPRING' | 'SUMMER' | 'FALL'; year: number; name: string; startDate: string; endDate: string; calendarPeriods?:CalendarPeriod[] }
interface Value { semesters: Semester[]; semester: Semester | null; selectedId: string; select: (id: string) => void; reload: () => void; request: AdminGet; loading: boolean; error: string }
const Context = createContext<Value | null>(null)
export function SemesterProvider({ request, children }: { request: AdminGet; children: ReactNode }) {
 const [semesters,setSemesters]=useState<Semester[]>([])
 const [selectedId,setSelectedId]=useState('')
 const [loading,setLoading]=useState(true)
 const [error,setError]=useState('')
 const [version,setVersion]=useState(0)
 useEffect(()=>{
  const controller=new AbortController();setLoading(true);setError('')
  request<Semester[]>('/admin/semesters',controller.signal).then(rows=>{
   if(controller.signal.aborted)return
   setSemesters(rows)
   setSelectedId(old=>rows.some(item=>String(item.semesterId)===old)?old:String((rows.find(item=>item.startDate<=todayVN()&&item.endDate>=todayVN())??rows[0])?.semesterId??''))
  }).catch(reason=>{if(!controller.signal.aborted)setError(reason instanceof Error?reason.message:'Không thể tải học kỳ.')}).finally(()=>{if(!controller.signal.aborted)setLoading(false)})
  return()=>controller.abort()
 },[request,version])
 const semester=semesters.find(item=>String(item.semesterId)===selectedId)??null
 const scopedGet=useCallback<AdminGet>((path,signal)=>{
  const base=path.split('?')[0]
  const scoped=['/admin/overview','/admin/trips','/admin/trips/slot','/admin/trips/recurring','/admin/demand','/admin/wishlists','/admin/reports'].includes(base)
  return request(path+(scoped&&selectedId?(path.includes('?')?'&':'?')+'semesterId='+selectedId:''),signal)
 },[request,selectedId])
 return <Context.Provider value={{semesters,semester,selectedId,select:setSelectedId,reload:()=>setVersion(v=>v+1),request:scopedGet,loading,error}}>{children}</Context.Provider>
}
export function useSemester(){const value=useContext(Context);if(!value)throw new Error('Missing semester context');return value}
export function SemesterSelector(){
 const {semesters,selectedId,select,loading,error,reload}=useSemester()
 return <div className="semester-filter">{error?<><p role="alert" className="operation-error">{error}</p><button className="secondary-button" onClick={reload}>Thử lại</button></>:<label>Học kỳ<select disabled={loading} value={selectedId} onChange={event=>select(event.target.value)}><option value="">{loading?'Đang tải…':'Chọn học kỳ'}</option>{semesters.map(item=><option key={item.semesterId} value={item.semesterId}>{item.name}</option>)}</select></label>}</div>
}
