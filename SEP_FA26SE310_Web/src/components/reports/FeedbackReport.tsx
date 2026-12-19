import {useEffect,useState} from 'react'
import {useSemester} from '../../context/SemesterContext'
import type {ReportFilters} from '../../types/reporting'
interface RatingReport {items:{bookingId:number;routeName:string;travelDate:string;rating:number;comment:string}[];page:number;totalPages:number;totalElements:number;averageRating:number|null;routes:{routeId:number;routeName:string;count:number;average:number}[]}
export default function FeedbackReport({filters}:{filters:ReportFilters}){
 const {request,selectedId}=useSemester(),[page,setPage]=useState(0),[data,setData]=useState<RatingReport|null>(null),[loading,setLoading]=useState(true),[error,setError]=useState(''),[attempt,setAttempt]=useState(0)
 useEffect(()=>{const controller=new AbortController();setLoading(true);setError('');setData(null)
  const query=new URLSearchParams({semesterId:selectedId,from:filters.from,to:filters.to,page:String(page),size:'10'});if(filters.routeId)query.set('routeId',filters.routeId)
  request<RatingReport>('/admin/feedback?'+query,controller.signal).then(value=>{if(controller.signal.aborted)return;if(page>0&&page>=value.totalPages){setPage(Math.max(0,value.totalPages-1));return}setData(value)})
   .catch(e=>{if(!controller.signal.aborted)setError(e instanceof Error?e.message:'Không thể tải đánh giá.')}).finally(()=>{if(!controller.signal.aborted)setLoading(false)})
  return()=>controller.abort()
 },[request,selectedId,filters.from,filters.to,filters.routeId,page,attempt])
 if(loading)return <p role="status">Đang tải…</p>
 if(error)return <div><p className="operation-error" role="alert">{error}</p><button className="secondary-button" onClick={()=>setAttempt(v=>v+1)}>Thử lại</button></div>
 if(!data)return null
 return <section className="or-section"><div className="or-trip-state"><span>{data.totalElements} đánh giá</span><span>Trung bình: {data.averageRating===null?'—':data.averageRating.toFixed(2)+' / 5'}</span></div>
  {!data.totalElements?<p>Chưa có đánh giá trong khoảng ngày đã chọn.</p>:<>
   <div className="table-scroll"><table><thead><tr><th>Tuyến</th><th>Lượt đánh giá</th><th>Trung bình</th></tr></thead><tbody>{data.routes.map(route=><tr key={route.routeId}><td>{route.routeName}</td><td>{route.count}</td><td>{route.average.toFixed(2)} / 5</td></tr>)}</tbody></table></div>
   <div className="table-scroll"><table><thead><tr><th>Ngày đi</th><th>Tuyến</th><th>Đánh giá</th><th>Nhận xét</th></tr></thead><tbody>{data.items.map(item=><tr key={item.bookingId}><td>{item.travelDate.split('-').reverse().join('/')}</td><td>{item.routeName}</td><td>{item.rating} / 5</td><td>{item.comment||'—'}</td></tr>)}</tbody></table></div>
   <div className="report-pagination"><button className="secondary-button" disabled={page===0} onClick={()=>setPage(v=>v-1)}>Trước</button><span>Trang {page+1} / {data.totalPages}</span><button className="secondary-button" disabled={page+1>=data.totalPages} onClick={()=>setPage(v=>v+1)}>Sau</button></div>
  </>}
 </section>
}
