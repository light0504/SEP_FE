import { useMemo } from 'react'
import type { OperationalTrip, ReportDataset, ReportFilters, ReportSelection } from '../../types/reporting'
import { downloadReportCsv, reportNumber, reportSlotBuckets } from '../../services/reporting'
import { dateLabel } from '../../utils/calendar'

export interface SlotReportView { period: 'day' | 'week'; page: number }

export default function ReportSlotSummary({ trips, data, filters, onSelect, view, onViewChange }: {
  trips: OperationalTrip[]; data: ReportDataset; filters: ReportFilters; onSelect: (selection: ReportSelection) => void;
  view: SlotReportView; onViewChange: (view: SlotReportView) => void
}) {
  const { period, page } = view
  const buckets = useMemo(() => reportSlotBuckets(trips, data, filters, period), [trips, data, filters, period])
  const pages = Math.max(1, Math.ceil(buckets.length / 7))
  function download() {
    const route = data.routes.find(item => item.id === filters.routeId)?.name ?? 'Tất cả tuyến'
    const rows: unknown[][] = [
      ['DỮ LIỆU MÔ PHỎNG'], ['Tuyến', route], ['Chế độ', period === 'day' ? 'Ngày' : 'Tuần'],
      ['Từ ngày', 'Đến ngày', 'Slot', 'Tổng chuyến', 'Chuyến hoàn thành', 'Chuyến hủy', 'Hành khách riêng', 'Lượt khách', 'Xe hoạt động', 'Quãng đường (km)', 'Thời gian lái (phút)', 'Hiệu suất ghế (%)', 'Đúng giờ (%)'],
      ...buckets.flatMap(bucket => bucket.slots.map(item => {
        const s = item.summary
        return [bucket.from, bucket.to, item.slot, item.trips.length, s.completed, s.cancelled, s.passengers, s.boardings, s.vehicles, s.distanceKm, s.drivingMinutes,
          s.utilization === null ? '' : (s.utilization * 100).toFixed(2), s.onTime === null ? '' : (s.onTime * 100).toFixed(2)]
      })),
      ['Quy ước', 'Hành khách riêng không cộng dồn giữa các slot/ngày/tuần. Tuần tính từ thứ Hai đến Chủ nhật, giới hạn trong khoảng ngày đang lọc.'],
    ]
    downloadReportCsv(rows, 'fbus-slot-mock-' + period + '-' + filters.from + '-' + filters.to + '.csv')
  }
  return <section className="or-section or-slot-summary" aria-label="Báo cáo theo slot">
    <div className="or-section-heading"><h2>Báo cáo theo slot</h2><div className="or-slot-actions">
      <div className="or-switch" aria-label="Chu kỳ báo cáo"><button type="button" aria-pressed={period === 'day'} onClick={() => onViewChange({ period: 'day', page: 0 })}>Ngày</button><button type="button" aria-pressed={period === 'week'} onClick={() => onViewChange({ period: 'week', page: 0 })}>Tuần</button></div>
      <button type="button" className="secondary-button" disabled={!trips.length} onClick={download}>Tải CSV</button>
    </div></div>
    <div className="or-table-wrap"><table className="or-slot-table"><thead><tr><th>{period === 'day' ? 'Ngày' : 'Tuần'}</th>{[1, 2, 3, 4, 5, 6].map(slot => <th key={slot} scope="col">Slot {slot}</th>)}</tr></thead><tbody>
      {buckets.slice(page * 7, (page + 1) * 7).map(bucket => <tr key={bucket.weekStart}>
        <th scope="row">{period === 'day' ? dateLabel(bucket.from) : 'Tuần ' + dateLabel(bucket.weekStart)}{period === 'week' && <small>{dateLabel(bucket.from)} – {dateLabel(bucket.to)}</small>}</th>
        {bucket.slots.map(item => <td key={item.slot}>{item.trips.length ? <button type="button" className="or-slot-cell"
          aria-label={'Xem slot ' + item.slot + ', ' + dateLabel(bucket.from) + (bucket.from !== bucket.to ? ' đến ' + dateLabel(bucket.to) : '') + ', ' + item.trips.length + ' chuyến, ' + item.summary.boardings + ' lượt khách'}
          onClick={() => onSelect({ group: 'slot', id: bucket.from + '|' + bucket.to + '|' + item.slot, name: 'Slot ' + item.slot + ' · ' + dateLabel(bucket.from) + (bucket.from !== bucket.to ? ' – ' + dateLabel(bucket.to) : '') })}>
          <strong>{item.trips.length} chuyến</strong><span>{reportNumber(item.summary.boardings)} lượt khách</span><small>{item.summary.completed} hoàn thành{item.summary.cancelled > 0 ? ' · ' + item.summary.cancelled + ' hủy' : ''}</small>
        </button> : <span className="or-slot-empty" aria-label="Không có chuyến">—</span>}</td>)}
      </tr>)}
    </tbody></table></div>
    {pages > 1 && <div className="or-pagination"><button type="button" className="secondary-button" disabled={!page} onClick={() => onViewChange({ period, page: page - 1 })}>Trước</button><span>{page + 1}/{pages}</span><button type="button" className="secondary-button" disabled={page + 1 >= pages} onClick={() => onViewChange({ period, page: page + 1 })}>Sau</button></div>}
    {period === 'week' && <small className="or-slot-note">Thứ Hai – Chủ nhật, trong khoảng ngày đang lọc.</small>}
  </section>
}