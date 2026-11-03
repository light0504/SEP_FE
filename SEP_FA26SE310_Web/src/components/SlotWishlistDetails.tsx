import { useEffect, useState } from 'react'
import type { AdminGet } from '../services/apiClient'
import type { AdminWishlist } from '../types/transport'

export default function SlotWishlistDetails({ request, date, slot }: { request: AdminGet; date: string; slot: number }) {
  const [items, setItems] = useState<AdminWishlist[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    const controller = new AbortController(); setLoading(true); setError(''); setItems([])
    request<AdminWishlist[]>('/admin/wishlists?date=' + date + '&slot=' + slot, controller.signal)
      .then(data => { if (!controller.signal.aborted) setItems(data) })
      .catch(reason => { if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : 'Không thể tải wishlist.') })
      .finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [request, date, slot, attempt])
  return <section className="slot-wishlists"><h3>Wishlist</h3>
    {loading ? <p role="status">Đang tải…</p> : error ? <div role="alert"><p className="operation-error">{error}</p><button className="secondary-button" onClick={() => setAttempt(value => value + 1)}>Thử lại</button></div> : items.length ? <div className="table-scroll"><table><thead><tr><th scope="col">Người đăng ký</th><th scope="col">Tuyến / Chặng</th></tr></thead><tbody>{items.map(item => <tr key={item.wishlistId}><td><strong>{item.fullName}</strong><small>{item.email}</small></td><td>{item.routeName}<small>{item.boardingStop} → {item.alightingStop}</small></td></tr>)}</tbody></table></div> : <p>Chưa có wishlist.</p>}
  </section>
}
