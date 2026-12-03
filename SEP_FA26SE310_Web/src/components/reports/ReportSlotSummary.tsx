import { useMemo } from 'react'
import type { OperationalTrip, ReportDataset, ReportFilters, ReportSelection } from '../../types/reporting'
import { downloadReportCsv, reportNumber, reportPhaseLabel, reportSlotBuckets, reportSlotPages } from '../../services/reporting'
import { dateLabel } from '../../utils/calendar'

export interface SlotReportView { period:'day'|'week';page:number }

export default function ReportSlotSummary({trips,data,filters,onSelect,view,onViewChange}:{
  trips:OperationalTrip[];data:ReportDataset;filters:ReportFilters;onSelect:(selection:ReportSelection)=>void;
  view:SlotReportView;onViewChange:(view:SlotReportView)=>void
}){
  const {period}=view
  const buckets=useMemo(()=>reportSlotBuckets(trips,data,filters,period),[trips,data,filters,period])
  const weeks=useMemo(()=>reportSlotPages(buckets,filters),[buckets,filters])
  const pages=Math.max(1,weeks.length)
  const page=Math.min(view.page,pages-1)
  const week=weeks[page]
  const visible=week?.buckets??[]
  const phases=[...new Set(visible.map(bucket=>bucket.phase))]
  function download(){
    downloadReportCsv([
      ['BÁO CÁO VẬN HÀNH'],['Học kỳ',data.semesterName],['Tuyến',data.routes.find(item=>item.id===filters.routeId)?.name??'Tất cả tuyến'],['Chế độ',period==='day'?'Ngày':'Tuần'],
      ['Từ ngày','Đến ngày','Loại lịch','Slot','Tổng chuyến','Chuyến hoàn thành','Chuyến hủy','Hành khách riêng','Lượt lên xe','Lượt đặt chỗ','Vắng mặt','Khách vãng lai','Xe hoạt động','Quãng đường (km)','Thời gian lái (phút)','Hiệu suất ghế (%)','Đúng giờ (%)'],
      ...buckets.flatMap(bucket=>bucket.slots.map(item=>{const s=item.summary;return [bucket.from,bucket.to,reportPhaseLabel(bucket.phase),item.label,item.trips.length,s.completed,s.cancelled,s.passengers,s.boardings,s.bookings,s.noShows,s.walkIns,s.vehicles,s.distanceKm,s.drivingMinutes,s.utilization===null?'':(s.utilization*100).toFixed(2),s.onTime===null?'':(s.onTime*100).toFixed(2)]})),
    ],'fbus-slot-'+period+'-'+filters.from+'-'+filters.to+'.csv')
  }
  return <section className="or-section or-slot-summary" aria-label="Báo cáo theo slot">
    <div className="or-section-heading"><h2>Báo cáo theo slot</h2><div className="or-slot-actions"><div className="or-switch" role="group" aria-label="Chu kỳ báo cáo"><button type="button" aria-pressed={period==='day'} onClick={()=>onViewChange({period:'day',page})}>Ngày</button><button type="button" aria-pressed={period==='week'} onClick={()=>onViewChange({period:'week',page})}>Tuần</button></div><button type="button" className="secondary-button" disabled={!trips.length} onClick={download}>Tải CSV</button></div></div>
    {week&&<div className="or-week-navigation"><button type="button" className="secondary-button" disabled={!page} onClick={()=>onViewChange({period,page:page-1})}>‹ Tuần trước</button><strong>{dateLabel(week.from)} – {dateLabel(week.to)}</strong><button type="button" className="secondary-button" disabled={page+1>=pages} onClick={()=>onViewChange({period,page:page+1})}>Tuần sau ›</button></div>}
    {phases.map(phase=>{
      const rows=visible.filter(bucket=>bucket.phase===phase)
      const columns=[...new Map(buckets.filter(bucket=>bucket.phase===phase).flatMap(bucket=>bucket.slots).map(slot=>[slot.slot,{slot:slot.slot,label:slot.label}])).values()].sort((a,b)=>a.slot-b.slot)
      return <section className="or-calendar-section" key={phase}>{phase!=='FIRST_12_WEEKS'&&<h3>{reportPhaseLabel(phase)}</h3>}<div className="or-table-wrap"><table className="or-slot-table"><thead><tr><th>{period==='day'?'Ngày':'Tuần'}</th>{columns.map(slot=><th key={slot.slot} scope="col">{slot.label}</th>)}</tr></thead><tbody>
        {rows.map(bucket=><tr key={bucket.weekStart+bucket.phase}><th scope="row">{period==='day'?dateLabel(bucket.from):'Tuần '+dateLabel(bucket.weekStart)}{period==='week'&&<small>{dateLabel(bucket.from)} – {dateLabel(bucket.to)}</small>}</th>{columns.map(column=>{const item=bucket.slots.find(slot=>slot.slot===column.slot);return <td key={column.slot}>{item&&item.trips.length?<button type="button" className="or-slot-cell" aria-label={'Xem '+item.label+', '+dateLabel(bucket.from)+(bucket.from!==bucket.to?' đến '+dateLabel(bucket.to):'')+', '+item.trips.length+' chuyến, '+item.summary.boardings+' lượt khách'} onClick={()=>onSelect({group:'slot',id:bucket.from+'|'+bucket.to+'|'+item.slot+'|'+phase,name:item.label+' · '+dateLabel(bucket.from)+(bucket.from!==bucket.to?' – '+dateLabel(bucket.to):'')})}><strong>{item.trips.length} chuyến</strong><span>{item.summary.bookings} lượt đặt chỗ</span><span>{reportNumber(item.summary.boardings)} lượt khách</span><small>{item.summary.completed} hoàn thành{item.summary.cancelled>0?' · '+item.summary.cancelled+' hủy':''}</small></button>:<span className="or-slot-empty" aria-label="Không có chuyến">—</span>}</td>})}</tr>)}
      </tbody></table></div></section>
    })}
    {!buckets.length&&<p className="or-empty">Chưa có lịch áp dụng.</p>}
  </section>
}
