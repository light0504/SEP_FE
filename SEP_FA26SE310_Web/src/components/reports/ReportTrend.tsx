import { useMemo, useState } from 'react'
import type { OperationalTrip, ReportFilters } from '../../types/reporting'
import { reportNumber, reportTrend } from '../../services/reporting'
import { dateLabel, todayVN } from '../../utils/calendar'

export default function ReportTrend({trips,filters}:{trips:OperationalTrip[];filters:ReportFilters}){
  const [period,setPeriod]=useState<'day'|'week'>('day')
  const today=todayVN()
  const rows=useMemo(()=>reportTrend(trips,filters,period,today),[trips,filters,period,today])
  const peak=Math.max(1,...rows.map(row=>row.boardings))
  return <section className="or-section">
    <div className="or-section-heading"><h2>Lượt khách theo {period==='day'?'ngày':'tuần'}</h2><div className="or-switch" role="group" aria-label="Chu kỳ biểu đồ">
      <button type="button" aria-pressed={period==='day'} onClick={()=>setPeriod('day')}>Ngày</button>
      <button type="button" aria-pressed={period==='week'} onClick={()=>setPeriod('week')}>Tuần</button>
    </div></div>
    {!rows.length?<p className="or-empty">Chưa có dữ liệu trong khoảng ngày đã chọn.</p>:<div className="or-trend" role="img" aria-label={rows.map(row=>dateLabel(row.from)+(row.from!==row.to?' – '+dateLabel(row.to):'')+': '+row.boardings+' lượt khách').join('; ')}>
      {rows.map(row=><div className="or-trend-day" key={row.from} title={dateLabel(row.from)+(row.from!==row.to?' – '+dateLabel(row.to):'')+': '+row.boardings+' lượt khách'}>
        <span>{reportNumber(row.boardings)}</span><div className="or-trend-track"><div style={{height:row.boardings/peak*100+'%'}}/></div><small>{dateLabel(row.from).slice(0,5)}</small>
      </div>)}
    </div>}
  </section>
}
