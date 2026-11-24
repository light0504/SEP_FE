import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import type { AuthenticatedGet, AuthenticatedPut } from '../services/apiClient';
import type { NotificationVersion, UnreadNotifications } from '../types/notifications';

export function useUnreadNotifications(request: AuthenticatedGet, update: AuthenticatedPut, enabled: boolean, owner: number) {
  const [state, setState] = useState({ owner, count: 0 });
  const revision = useRef(0);
  useEffect(() => {
    const controller = new AbortController();
    revision.current++;
    if (!enabled) { setState({ owner, count: 0 }); return () => { revision.current++; }; }
    let pending = false;
    async function load() {
      if (pending || controller.signal.aborted) return;
      pending = true;
      const current = revision.current;
      try {
        const result = await request<UnreadNotifications>('/student/notifications/unread-count', controller.signal);
        if (!controller.signal.aborted && current === revision.current) setState({ owner, count: result.unreadCount });
      } catch {
        // Keep the last known count during a temporary connection failure.
      } finally { pending = false; }
    }
    void load();
    const timer = setInterval(() => { if (AppState.currentState === 'active') void load(); }, 5000);
    const listener = AppState.addEventListener('change', next => { if (next === 'active') void load(); });
    return () => { controller.abort(); revision.current++; clearInterval(timer); listener.remove(); };
  }, [request, enabled, owner]);

  const markNotificationsRead = useCallback(async (notifications: NotificationVersion[], signal?: AbortSignal) => {
    if (!enabled || !notifications.length || signal?.aborted) return;
    const current = ++revision.current;
    try {
      const result = await update<UnreadNotifications>('/student/notifications/read', { notifications }, signal);
      if (current === revision.current && !signal?.aborted) {
        revision.current++;
        setState({ owner, count: result.unreadCount });
      }
    } finally { if (current === revision.current) revision.current++; }
  }, [update, enabled, owner]);

  return { unreadNotificationCount: enabled && state.owner === owner ? state.count : 0, markNotificationsRead };
}
