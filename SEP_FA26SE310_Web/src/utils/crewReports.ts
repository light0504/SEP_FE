export const reportStatuses: Record<string, string> = { OPEN: 'Mới gửi', IN_REVIEW: 'Đang xử lý', RESOLVED: 'Đã xử lý' }
export const reportCategories: Record<string, string> = { VEHICLE: 'Phương tiện', CAPACITY: 'Sức chứa', DELAY: 'Trễ giờ / tuyến đường', PASSENGER: 'Hành khách', OTHER: 'Khác' }
export const reportPriorities: Record<string, string> = { LOW: 'Thấp', NORMAL: 'Bình thường', URGENT: 'Khẩn cấp' }
export function reportTimestamp(value: string | null | undefined) {
  return value ? new Date(value + '+07:00').toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' }) : '—'
}
