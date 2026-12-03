import type { ReportSummary } from '../../types/reporting'
import { reportDuration, reportNumber, reportPercent } from '../../services/reporting'

export default function ReportMetrics({ summary, stop = false }: { summary: ReportSummary; stop?: boolean }) {
  const cards = [
    { label: 'Hành khách', value: reportNumber(summary.passengers) },
    { label: 'Lượt lên xe', value: reportNumber(summary.boardings) },
    { label: 'Xe hoạt động', value: reportNumber(summary.vehicles) },
    { label: stop ? 'Lượt xe ghé đón' : 'Chuyến hoàn thành', value: reportNumber(summary.completed) },
    ...(!stop ? [
      { label: 'Quãng đường (km)', value: reportNumber(summary.distanceKm, 1) },
      { label: 'Thời gian lái xe', value: reportDuration(summary.drivingMinutes) },
      { label: 'Hiệu suất ghế', value: reportPercent(summary.utilization) },
      { label: 'Tỉ lệ đúng giờ', value: reportPercent(summary.onTime) },
    ] : []),
  ]
  return <div className="or-metrics">{cards.map(card => <article key={card.label}><span>{card.label}</span><strong>{card.value}</strong></article>)}</div>
}
