import { useMemo, useState } from 'react'
import type { OperationalTrip, ReportDataset, ReportFilters } from '../../types/reporting'
import { downloadReportCsv, reportFrequency, reportNumber } from '../../services/reporting'
import { dateLabel, todayVN } from '../../utils/calendar'

export default function ReportFrequency({trips,data,filters}:{trips:OperationalTrip[];data:ReportDataset;filters:ReportFilters}){
  const [metric,setMetric]=useState<'boardings'|'completed'>('boardings')
  const [page,setPage]=useState(0)
  const today=todayVN()
  const {weeks,weekdays}=useMemo(()=>reportFrequency(trips,filters,today),[trips,filters,today])
  const average=(row:typeof weekdays[number])=>metric==='boardings'?row.averageBoardings:row.averageCompleted
  const maximum=Math.max(0,...weekdays.map(row=>average(row)??0))
  const leaders=maximum>0?weekdays.filter(row=>Math.abs((average(row)??0)-maximum)<1e-9):[]
  const unit=metric==='boardings'?'lượt lên xe/ngày':'chuyến/ngày'
  const pages=Math.max(1,Math.ceil(weeks.length/10))
  function download(){
    downloadReportCsv([
      ['BÁO CÁO THEO TUẦN VÀ THỨ'],['Học kỳ',data.semesterName],['Cập nhật',data.generatedAt],
      ['Từ ngày',filters.from,'Đến ngày',filters.to<today?filters.to:today],['Tuyến',data.routes.find(route=>route.id===filters.routeId)?.name??'Tất cả tuyến'],
      [],['Từ ngày','Đến ngày','Số ngày','Chuyến hoàn thành','Lượt lên xe'],
      ...weeks.map(row=>[row.from,row.to,row.days,row.completed,row.boardings]),
      [],['Thứ','Số ngày','Chuyến hoàn thành','Lượt lên xe','TB chuyến/ngày','TB lượt lên xe/ngày'],
      ...weekdays.map(row=>[row.label,row.days,row.completed,row.boardings,row.averageCompleted,row.averageBoardings]),
    ],'fbus-tuan-thu-'+filters.from+'-'+filters.to+'.csv')
  }
  if(!weeks.length)return <section className="or-section or-empty">Chưa có dữ liệu trong khoảng ngày đã chọn.</section>
  return <>
    <section className="or-section">
      <div className="or-section-heading"><h2>Tần suất theo thứ</h2><div className="or-switch" role="group" aria-label="Chỉ số tần suất">
        <button type="button" aria-pressed={metric==='boardings'} onClick={()=>setMetric('boardings')}>Lượt lên xe</button>
        <button type="button" aria-pressed={metric==='completed'} onClick={()=>setMetric('completed')}>Chuyến hoàn thành</button>
      </div></div>
      {leaders.length>0&&<p className="or-frequency-peak">Cao nhất: {leaders.map(row=>row.label).join(', ')} · {reportNumber(maximum,2)} {unit}</p>}
      <div className="or-trend" role="img" aria-label={weekdays.map(row=>row.label+': '+reportNumber(average(row),2)+' '+unit).join('; ')}>
        {weekdays.map(row=><div className="or-trend-day" key={row.day} title={row.label+': '+reportNumber(average(row),2)+' '+unit}>
          <span>{reportNumber(average(row),2)}</span><div className="or-trend-track"><div style={{height:(maximum?(average(row)??0)/maximum*100:0)+'%'}}/></div><strong>{row.label}</strong>
        </div>)}
      </div>
      <div className="or-table-wrap"><table><thead><tr><th>Thứ</th><th>Số ngày</th><th>Chuyến hoàn thành</th><th>Lượt lên xe</th><th>TB {unit}</th></tr></thead>
        <tbody>{weekdays.map(row=><tr key={row.day} className={leaders.some(leader=>leader.day===row.day)?'or-frequency-leading':undefined}>
          <th scope="row">{row.label}</th><td>{row.days}</td><td>{reportNumber(row.completed)}</td><td>{reportNumber(row.boardings)}</td><td>{reportNumber(average(row),2)}</td>
        </tr>)}</tbody></table></div>
    </section>
    <section className="or-section">
      <div className="or-section-heading"><h2>Tổng hợp {weeks.length} tuần</h2><button type="button" className="secondary-button" onClick={download}>Xuất CSV theo tuần / thứ</button></div>
      <div className="or-table-wrap"><table><thead><tr><th>Tuần</th><th>Số ngày</th><th>Chuyến hoàn thành</th><th>Lượt lên xe</th></tr></thead>
        <tbody>{weeks.slice(page*10,(page+1)*10).map(row=><tr key={row.from}><th scope="row">{dateLabel(row.from)} – {dateLabel(row.to)}</th><td>{row.days}</td><td>{reportNumber(row.completed)}</td><td>{reportNumber(row.boardings)}</td></tr>)}</tbody></table></div>
      {pages>1&&<div className="or-pagination"><button type="button" className="secondary-button" disabled={!page} onClick={()=>setPage(page-1)}>Trước</button><span>Trang {page+1}/{pages}</span><button type="button" className="secondary-button" disabled={page+1>=pages} onClick={()=>setPage(page+1)}>Sau</button></div>}
    </section>
  </>
}
