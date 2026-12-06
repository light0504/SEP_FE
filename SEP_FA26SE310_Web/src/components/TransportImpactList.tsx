import {useState} from 'react'
import type {TransportAffectedTrip} from '../types/transport'
import {dateLabel} from '../utils/calendar'

export default function TransportImpactList({trips,busy}:{trips:TransportAffectedTrip[];busy:boolean}){
  const [page,setPage]=useState(0)
  const pages=Math.max(1,Math.ceil(trips.length/10)),currentPage=Math.min(page,pages-1)
  return <section className="resource-impact-list" aria-label="Danh sách chuyến bị hủy"><h3>Chuyến/slot bị hủy</h3>
    {!trips.length?<p>Không có chuyến bị ảnh hưởng.</p>:<div className="resource-impact-table"><table><thead><tr><th>Ngày · Slot</th><th>Chuyến xe</th><th>Xe</th><th>Chỗ đã đặt</th></tr></thead><tbody>
      {trips.slice(currentPage*10,(currentPage+1)*10).map(trip=><tr key={trip.tripId}><td>{dateLabel(trip.date)}<span>{trip.slotLabel} · {trip.time.slice(0,5)}</span></td><td>{trip.routeName}<span>{trip.tripCode}</span>{trip.executionStatus==='IN_PROGRESS'&&<strong className="operation-error">Đang chạy</strong>}</td><td>{trip.vehicle}</td><td>{trip.bookings}</td></tr>)}
    </tbody></table></div>}
    {pages>1&&<div className="resource-pagination"><button type="button" className="secondary-button" disabled={busy||!currentPage} onClick={()=>setPage(currentPage-1)}>Trước</button><span>Trang {currentPage+1}/{pages}</span><button type="button" className="secondary-button" disabled={busy||currentPage+1>=pages} onClick={()=>setPage(currentPage+1)}>Sau</button></div>}
  </section>
}
