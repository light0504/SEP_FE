export function compactRequestPath(path: string, method = 'GET'): string {
  const [base, query = ''] = path.split('?');
  if (new URLSearchParams(query).has('compact')) return path;
  const compact = method === 'GET' && base === '/admin/users';
  return compact ? path + (query ? '&' : '?') + 'compact=true' : path;
}
