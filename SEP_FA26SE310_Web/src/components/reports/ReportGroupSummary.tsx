import type { ReportDataset, ReportFilters, ReportGroup, ReportGroupRow, ReportSelection } from '../../types/reporting'
import { downloadReportCsv, reportNumber, reportPercent } from '../../services/reporting'

export const reportGroupOptions:{id:ReportGroup;label:string}[]=[{id:'route',label:'Tuyến'},{id:'stop',label:'Điểm đón'},{id:'driver',label:'Tài xế'},{id:'vehicle',label:'Xe'}]

export default function ReportGroupSummary({rows,group,onGroup,onSelect,data,filters}:{rows:ReportGroupRow[];group:ReportGroup;onGroup:(group:ReportGroup)=>void;onSelect:(row:ReportSelection)=>void;data:ReportDataset;filters:ReportFilters}){
  const label=reportGroupOptions.find(item=>item.id===group)!.label
  function download(){
    const stop=group==='stop'
    downloadReportCsv([
      ['BÁO CÁO VẬN HÀNH'],['Học kỳ',data.semesterName],['Từ ngày',filters.from,'Đến ngày',filters.to],['Tuyến',data.routes.find(route=>route.id===filters.routeId)?.name??'Tất cả tuyến'],
      [label,'Hành khách riêng','Lượt lên xe','Lượt đặt chỗ','Vắng mặt','Khách vãng lai','Xe hoạt động',stop?'Lượt xe ghé đón':'Chuyến hoàn thành','Chuyến hủy',...(!stop?['Quãng đường (km)','Thời gian lái (phút)','Hiệu suất ghế (%)','Đúng giờ (%)']:[])],
      ...rows.map(row=>{const s=row.summary;return [row.name,s.passengers,s.boardings,s.bookings,s.noShows,s.walkIns,s.vehicles,s.completed,s.cancelled,...(!stop?[s.distanceKm,s.drivingMinutes,s.utilization===null?'':(s.utilization*100).toFixed(2),s.onTime===null?'':(s.onTime*100).toFixed(2)]:[])]}),
    ],'fbus-thong-ke-'+group+'-'+filters.from+'-'+filters.to+'.csv')
  }
  return <section className="or-section">
    <div className="or-section-heading"><div className="or-switch" role="group" aria-label="Nhóm thống kê">{reportGroupOptions.map(item=><button type="button" key={item.id} aria-pressed={group===item.id} onClick={()=>onGroup(item.id)}>{item.label}</button>)}</div><button type="button" className="secondary-button" disabled={!rows.length} onClick={download}>Tải CSV</button></div>
    {!rows.length?<p className="or-empty">Không có dữ liệu.</p>:<div className="or-table-wrap"><table><thead><tr><th>{label}</th><th>Hành khách</th><th>Lượt lên xe</th><th>{group==='stop'?'Lượt xe ghé đón':'Chuyến hoàn thành'}</th>{group!=='stop'&&<><th>km</th><th>Hiệu suất ghế</th><th>Đúng giờ</th></>}<th><span className="or-sr-only">Thao tác</span></th></tr></thead><tbody>
      {rows.map(row=><tr key={row.id}><th scope="row">{row.name}</th><td>{reportNumber(row.summary.passengers)}</td><td>{reportNumber(row.summary.boardings)}</td><td>{reportNumber(row.summary.completed)}{row.summary.cancelled>0&&<small>{row.summary.cancelled} hủy</small>}</td>{group!=='stop'&&<><td>{reportNumber(row.summary.distanceKm,1)}</td><td>{reportPercent(row.summary.utilization)}</td><td>{reportPercent(row.summary.onTime)}</td></>}<td><button type="button" className="secondary-button" aria-label={'Xem báo cáo '+row.name} onClick={()=>onSelect(row)}>Chi tiết</button></td></tr>)}
    </tbody></table></div>}
  </section>
}
