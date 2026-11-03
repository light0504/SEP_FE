import { useCallback, useEffect, useRef, useState } from 'react';
import { useAppContext } from '../context/AppContext';
import type { Wishlist, WishlistInput } from '../types/scheduling';

export function useWishlists(enabled = true) {
  const { apiGet, apiPost, apiPut, authSession } = useAppContext();
  const [items, setItems] = useState<Wishlist[]>([]);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const busyRef = useRef(false);
  const mounted = useRef(true);
  const live = !!authSession;
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  useEffect(() => {
    if (!enabled || !live) return;
    const controller = new AbortController(); setLoading(true); setError('');
    apiGet<Wishlist[]>('/student/wishlists', controller.signal).then(data => {
      if (!Array.isArray(data)) throw new Error('Dữ liệu wishlist không hợp lệ.');
      if (!controller.signal.aborted) setItems(data);
    }).catch(reason => { if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : 'Không thể tải wishlist.'); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [apiGet, enabled, live, attempt]);
  const run = async (action: () => Promise<Wishlist>) => {
    if (busyRef.current) return;
    busyRef.current = true; setBusy(true); setError('');
    try { const item = await action(); if (mounted.current) setItems(current => [item, ...current.filter(row => row.wishlistId !== item.wishlistId)]); }
    catch (reason) { if (mounted.current) setError(reason instanceof Error ? reason.message : 'Không thể cập nhật wishlist.'); }
    finally { busyRef.current = false; if (mounted.current) setBusy(false); }
  };
  return { items, loading, busy, error, reload: useCallback(() => setAttempt(value => value + 1), []),
    join: (input: WishlistInput) => run(() => apiPost<Wishlist>('/student/wishlists', input)),
    cancel: (id: number) => run(() => apiPut<Wishlist>('/student/wishlists/' + id + '/cancel', {})) };
}
