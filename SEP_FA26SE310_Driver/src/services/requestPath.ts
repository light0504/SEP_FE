export function compactRequestPath(path: string, method = 'GET'): string {
  const [base, query = ''] = path.split('?');
  if (new URLSearchParams(query).has('compact')) return path;
  const compact = (method === 'GET' && ['/student/trips', '/staff/schedule', '/staff/trips', '/lecturer/booking-plans'].includes(base))
    || (method === 'PUT' && /^\/staff\/trips\/\d+\/(passengers\/\d+|progress)$/.test(base));
  return compact ? path + (query ? '&' : '?') + 'compact=true' : path;
}
