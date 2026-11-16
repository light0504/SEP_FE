import type { ReportSummary } from '../../types/reporting'
import { reportDuration, reportNumber, reportPercent } from '../../services/reporting'

export default function ReportMetrics({ summary, stop = false }: { summary: ReportSummary; stop?: boolean }) {
  const cards = [
    { label: 'Hành khách', value: reportNumber(summary.passengers), note: reportNumber(summary.boardings) + ' lượt lên xe' },
    { label: 'Xe hoạt động', value: reportNumber(summary.vehicles), note: 'Trong kỳ đã chọn' },
    { label: stop ? 'Lượt xe ghé đón' : 'Chuyến hoàn thành', value: reportNumber(summary.completed), note: reportNumber(summary.cancelled) + ' chuyến hủy' },
    ...(!stop ? [
      { label: 'Quãng đường', value: reportNumber(summary.distanceKm, 1), note: 'km thực tế' },
      { label: 'Thời gian lái xe', value: reportDuration(summary.drivingMinutes), note: 'Không gồm thời gian dừng' },
      { label: 'Hiệu suất ghế', value: reportPercent(summary.utilization), note: 'Hành khách-km / ghế-km' },
      { label: 'Tỉ lệ đúng giờ', value: reportPercent(summary.onTime), note: 'Đến trễ tối đa 5 phút' },
    ] : []),
  ]
  return <div className="or-metrics">{cards.map(card => <article key={card.label}><span>{card.label}</span><strong>{card.value}</strong><small>{card.note}</small></article>)}</div>
}