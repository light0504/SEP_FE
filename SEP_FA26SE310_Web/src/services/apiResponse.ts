/** An unconfigured GPS route/path is a valid empty result, not a malformed response. */
export function readAdminPayload<T>(path: string, method: string, response: {data?: T | null}): T {
  const nullable = method === 'GET' && /^\/admin\/tracking\/(routes\/\d+|trips\/\d+\/path)$/.test(path.split('?')[0]);
  if (method === 'GET' && (response.data === undefined || (response.data === null && !nullable))) {
    throw new Error('Máy chủ trả về dữ liệu không hợp lệ.');
  }
  return response.data as T;
}
