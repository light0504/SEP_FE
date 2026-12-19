export function formatBookingTimestamp(value: string): string {
  // The API example has no timezone. Display its wall-clock time without assuming UTC.
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::\d{2}(?:\.\d+)?)?$/.exec(value);
  if (!match) return value;
  const [, year, month, day, hour, minute] = match;
  return `${day}/${month}/${year} · ${hour}:${minute}`;
}

export function bookingStatusLabel(status: string): string {
  return ({ CANCELLED: 'Đã hủy', RESERVED: 'Đã đặt', CHECKED_IN: 'Đã xác nhận lên xe' } as Record<string, string>)[status] || status;
}

export function parseServiceTime(value: string): number {
  const normalized=value.replace(/(\.\d{3})\d+/, '$1');
  return Date.parse(/(?:Z|[+-]\d{2}:\d{2})$/i.test(normalized)?normalized:normalized+'+07:00');
}
