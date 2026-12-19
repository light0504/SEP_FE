import FeedbackReport from './FeedbackReport'
import {useEffect,useMemo,useRef,useState,type FormEvent} from 'react'
import {useSemester,type Semester} from '../../context/SemesterContext'
import type {ReportDataset,ReportFilters,ReportGroup,ReportSelection} from '../../types/reporting'
import {downloadReportCsv,filterReportTrips,loadReportDataset,reportGroups,reportPercent,selectReportTrips,summarizeReport} from '../../services/reporting'
import {addDays,dateLabel,todayVN} from '../../utils/calendar'
import ReportMetrics from './ReportMetrics'
import ReportTrend from './ReportTrend'
import ReportFrequency from './ReportFrequency'
import ReportGroupSummary from './ReportGroupSummary'
import ReportSlotSummary,{type SlotReportView} from './ReportSlotSummary'
import ReportTripList from './ReportTripList'
import TripReportDetail from './TripReportDetail'
import '../../styles/operationalReports.css'

export default function OperationalReports(){
  const {semester,request}=useSemester()
  if(!semester)return null
  return <ScopedReports key={semester.semesterId} semester={semester} request={request}/>
}
function ScopedReports({semester,request}:{semester:Semester;request:import('../../services/apiClient').AdminGet}){
  const today=todayVN(),latest=today<semester.startDate?semester.startDate:today>semester.endDate?semester.endDate:today
  const [scope,setScope]=useState<ReportFilters>({from:addDays(latest,-6)<semester.startDate?semester.startDate:addDays(latest,-6),to:latest,routeId:''})
  const [data,setData]=useState<ReportDataset|null>(null),[error,setError]=useState(''),[attempt,setAttempt]=useState(0),[loading,setLoading]=useState(true)
  useEffect(()=>{
    const controller=new AbortController();setLoading(true);setError('')
    loadReportDataset(request,semester.semesterId,controller.signal,scope).then(result=>{if(!controller.signal.aborted)setData(result)})
      .catch(e=>{if(!controller.signal.aborted)setError(e instanceof Error?e.message:'Không tải được báo cáo.')})
      .finally(()=>{if(!controller.signal.aborted)setLoading(false)})
    return()=>controller.abort()
  },[semester.semesterId,request,scope,attempt])
  return <div aria-busy={loading}>
    {loading&&<p role="status">Đang tải…</p>}
    {error&&<p role="alert">{error}<button onClick={()=>setAttempt(v=>v+1)}>Thử lại</button></p>}
    <div hidden={loading||!!error}>{data&&<ReportDashboard semester={semester} data={data} onScopeChange={setScope} onRefresh={()=>setAttempt(v=>v+1)}/>}</div>
  </div>
}

type Workspace='overview'|'slot'|'frequency'|'resource'|'feedback'
const workspaces:{id:Workspace;label:string}[]=[{id:'overview',label:'Tổng quan'},{id:'slot',label:'Theo slot'},{id:'frequency',label:'Theo tuần / thứ'},{id:'resource',label:'Theo tuyến / nhân sự / xe'},{id:'feedback',label:'Đánh giá'}]

function ReportDashboard({semester,data,onRefresh,onScopeChange}:{semester:Semester;data:ReportDataset;onRefresh:()=>void;onScopeChange:(filters:ReportFilters)=>void}){
  const today=todayVN()
  const latest=today<semester.startDate?semester.startDate:today>semester.endDate?semester.endDate:today
  const [filters,setFilters]=useState<ReportFilters>({from:addDays(latest,-6)<semester.startDate?semester.startDate:addDays(latest,-6),to:latest,routeId:''})
  const [draft,setDraft]=useState(filters),[error,setError]=useState('')
  const [workspace,setWorkspace]=useState<Workspace>('overview')
  const [slotView,setSlotView]=useState<SlotReportView>({period:'day',page:0})
  const [group,setGroup]=useState<ReportGroup>('route')
  const [selection,setSelection]=useState<ReportSelection|null>(null),[tripId,setTripId]=useState<string|null>(null)
  const heading=useRef<HTMLHeadingElement>(null)
  const trips=useMemo(()=>filterReportTrips(data,filters),[data,filters])
  const rows=useMemo(()=>reportGroups(trips,data,group),[trips,data,group])
  const selectedTrips=selection?selectReportTrips(trips,data,selection):trips
  const trip=tripId?selectedTrips.find(item=>item.id===tripId):null
  const summary=summarizeReport(trip?[trip]:selectedTrips,data,!trip&&selection?.group==='stop'?selection.id:undefined)
  const stateKey=filters.from+filters.to+filters.routeId+(selection?.group??'')+(selection?.id??'')
  function focusHeading(){window.requestAnimationFrame(()=>heading.current?.focus())}
  function updateFilters(next:ReportFilters){setFilters(next);setDraft(next);setSelection(null);setTripId(null);setSlotView(old=>({...old,page:0}));setError('');onScopeChange(next)}
  function apply(event:FormEvent){
    event.preventDefault()
    if(!draft.from||!draft.to){setError('Chọn khoảng ngày.');return}
    if(draft.from>draft.to){setError('Ngày kết thúc phải từ ngày bắt đầu.');return}
    if(draft.from<semester.startDate||draft.to>semester.endDate){setError('Chọn ngày trong '+semester.name+'.');return}
    updateFilters({...draft})
  }
  function quick(days:number|'semester'){updateFilters({...filters,from:days==='semester'?semester.startDate:addDays(latest,1-days)<semester.startDate?semester.startDate:addDays(latest,1-days),to:days==='semester'?semester.endDate:latest})}
  function openGroup(row:ReportSelection){setSelection(row);setTripId(null);focusHeading()}
  function download(){
    const stop=!trip&&selection?.group==='stop'
    downloadReportCsv([
      ['BÁO CÁO VẬN HÀNH'],['Học kỳ',semester.name],['Cập nhật',data.generatedAt],['Từ ngày',filters.from,'Đến ngày',filters.to],['Tuyến',data.routes.find(route=>route.id===filters.routeId)?.name??'Tất cả tuyến'],['Phạm vi',trip?.code??selection?.name??'Tổng quan'],
      ['Chỉ số','Giá trị'],['Hành khách riêng',summary.passengers],['Lượt lên xe',summary.boardings],['Lượt đặt chỗ',summary.bookings],['Vắng mặt',summary.noShows],['Khách vãng lai',summary.walkIns],['Xe hoạt động',summary.vehicles],[stop?'Lượt xe ghé đón':'Chuyến hoàn thành',summary.completed],['Chuyến chưa chạy',summary.scheduled],['Chuyến đang chạy',summary.inProgress],['Chuyến tạm dừng',summary.paused],['Chuyến hủy',summary.cancelled],...(!stop?[
        ['Quãng đường (km)',summary.distanceKm],['Thời gian lái (phút)',summary.drivingMinutes],['Hiệu suất ghế',reportPercent(summary.utilization)],['Đúng giờ',reportPercent(summary.onTime)],
      ]:[]),
    ],'fbus-tong-hop-'+filters.from+'-'+filters.to+'.csv')
  }
  return <div className="operational-reports">
    <div className="or-toolbar"><button type="button" className="secondary-button" onClick={onRefresh}>Tải lại</button><button type="button" className="secondary-button" onClick={download}>Xuất tổng hợp CSV</button></div>
    <form className="or-filters" onSubmit={apply}>
      <label>Từ ngày<input type="date" required min={semester.startDate} max={semester.endDate} value={draft.from} onChange={event=>setDraft(old=>({...old,from:event.target.value}))}/></label>
      <label>Đến ngày<input type="date" required min={semester.startDate} max={semester.endDate} value={draft.to} onChange={event=>setDraft(old=>({...old,to:event.target.value}))}/></label>
      <label className="or-route-filter">Tuyến<select value={draft.routeId} onChange={event=>setDraft(old=>({...old,routeId:event.target.value}))}><option value="">Tất cả tuyến</option>{data.routes.map(route=><option key={route.id} value={route.id}>{route.name}</option>)}</select></label>
      <button type="submit" className="primary-button">Áp dụng</button><button type="button" className="secondary-button" onClick={()=>quick(7)}>7 ngày</button><button type="button" className="secondary-button" onClick={()=>quick(28)}>4 tuần</button><button type="button" className="secondary-button" onClick={()=>quick(56)}>8 tuần</button><button type="button" className="secondary-button" onClick={()=>quick('semester')}>Cả học kỳ</button>
    </form>
    {error&&<p role="alert" className="or-error">{error}</p>}
    <div className="or-section-heading or-breadcrumb"><h2 ref={heading} tabIndex={-1}>{trip?trip.code:selection?selection.name:'Thống kê vận hành'}</h2>{(selection||tripId)&&<button type="button" className="secondary-button" onClick={()=>{if(tripId)setTripId(null);else setSelection(null);focusHeading()}}>‹ {tripId&&selection?selection.name:'Thống kê'}</button>}</div>
    <p className="or-period">{dateLabel(filters.from)} – {dateLabel(filters.to)} · {data.routes.find(route=>route.id===filters.routeId)?.name??'Tất cả tuyến'}</p>
    {trip?<TripReportDetail trip={trip} data={data}/>:selection?<><ReportMetrics summary={summary} stop={selection.group==='stop'}/><ReportTripList key={stateKey} trips={selectedTrips} data={data} stopId={selection.group==='stop'?selection.id:undefined} onTrip={id=>{setTripId(id);focusHeading()}}/></>:<>
      <div className="report-workspace-tabs" role="group" aria-label="Loại thống kê">{workspaces.map(item=><button type="button" key={item.id} aria-pressed={workspace===item.id} onClick={()=>setWorkspace(item.id)}>{item.label}</button>)}</div>
      {workspace==='overview'&&<><ReportMetrics summary={summary}/><div className="or-trip-state"><span>{summary.bookings} lượt đặt chỗ</span><span>{summary.noShows} vắng mặt</span><span>{summary.walkIns} khách vãng lai</span></div><div className="or-trip-state"><span>{summary.scheduled} chuyến chưa chạy</span><span>{summary.inProgress} đang chạy</span><span>{summary.paused} tạm dừng</span><span>{summary.cancelled} chuyến hủy</span></div>{!trips.length?<section className="or-section or-empty">Chưa có dữ liệu trong khoảng ngày đã chọn.</section>:<ReportTrend trips={trips} filters={filters}/>}</>}
      {workspace==='slot'&&<ReportSlotSummary trips={trips} data={data} filters={filters} onSelect={openGroup} view={slotView} onViewChange={setSlotView}/>}
      {workspace==='frequency'&&<ReportFrequency key={stateKey} trips={trips} data={data} filters={filters}/>}
      {workspace==='feedback'&&<FeedbackReport key={[filters.from,filters.to,filters.routeId].join('/')} filters={filters}/>}
      {workspace==='resource'&&<ReportGroupSummary rows={rows} group={group} onGroup={setGroup} onSelect={openGroup} data={data} filters={filters}/>}
    </>}
  </div>
}
