import { useEffect, useState } from 'react';
import { Alert, AppState, Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import * as SecureStore from 'expo-secure-store';

export type ReminderCandidate = { id: number; departureMs: number; body: string };
type Preferences = { enabled: boolean; minutes: number };
const DEFAULTS: Preferences = { enabled: false, minutes: 30 };
const PREFIX = 'fbus.trip-reminder.';
const CHANNEL = 'trip-reminders';
let syncQueue = Promise.resolve();

function enqueue(action: () => Promise<void>) {
  syncQueue = syncQueue.catch(() => undefined).then(action);
  return syncQueue;
}

const storageKey = (account: string) => PREFIX + Array.from(account.toLowerCase(), char => char.codePointAt(0)!.toString(16)).join('.');
export function departureTimestamp(value: string): number {
  const local = value.replace(' ', 'T');
  return Date.parse(/(?:Z|[+-]\d{2}:?\d{2})$/i.test(local) ? local : local + '+07:00');
}

if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
  });
}

async function scheduledReminders() {
  if (Platform.OS === 'web') return [];
  return (await Notifications.getAllScheduledNotificationsAsync()).filter(row => row.identifier.startsWith(PREFIX));
}

export function cancelTripReminders() {
  return enqueue(async () => {
    for (const row of await scheduledReminders()) await Notifications.cancelScheduledNotificationAsync(row.identifier);
  });
}

async function requestPermission() {
  if (Platform.OS === 'web') return false;
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL, { name: 'Nhắc chuyến xe', importance: Notifications.AndroidImportance.HIGH });
  }
  let permission = await Notifications.getPermissionsAsync();
  if (!permission.granted) permission = await Notifications.requestPermissionsAsync();
  return permission.granted;
}

async function reconcile(account: string, preferences: Preferences, candidates: ReminderCandidate[] | null) {
  if (Platform.OS === 'web') return;
  const scheduled = await scheduledReminders();
  if (!preferences.enabled || !(await Notifications.getPermissionsAsync()).granted) {
    for (const row of scheduled) await Notifications.cancelScheduledNotificationAsync(row.identifier);
    return;
  }
  if (!candidates) return; // Keep the last valid schedule while the network is unavailable.
  const now = Date.now();
  const items = candidates.filter(item => Number.isFinite(item.departureMs) && item.departureMs > now)
    .sort((a,b) => a.departureMs-b.departureMs).slice(0,50);
  const key = storageKey(account) + '.ledger';
  const stored = await SecureStore.getItemAsync(key);
  let ledger: Record<string, number> = {};
  try { if (stored) ledger = JSON.parse(stored); } catch { /* recover invalid local storage */ }
  const accountId = Array.from(account.toLowerCase()).reduce((hash,char)=>Math.imul(hash^char.codePointAt(0)!,16777619),2166136261)>>>0;
  for (const id of Object.keys(ledger)) if (ledger[id] < now - 86_400_000) delete ledger[id];
  const before = JSON.stringify(ledger);
  const desired = new Map(items.map(item => [
    PREFIX + accountId + '.' + item.id + '.' + item.departureMs + '.' + preferences.minutes,
    item,
  ]));
  const pending = new Map(scheduled.map(row => [row.identifier,row]));
  for (const row of scheduled) {
    const item=desired.get(row.identifier);
    if (!item || row.content.body!==item.body) {
      await Notifications.cancelScheduledNotificationAsync(row.identifier);
      pending.delete(row.identifier);
    }
  }
  for (const [identifier,item] of desired) {
    const ledgerId=identifier.slice(PREFIX.length);
    if (pending.has(identifier)) { ledger[ledgerId]=item.departureMs; continue; }
    const reminderAt = item.departureMs - preferences.minutes * 60_000;
    if (reminderAt <= now && ledger[ledgerId]) continue;
    await Notifications.scheduleNotificationAsync({
      identifier,
      content: { title: 'Sắp đến giờ chuyến xe', body: item.body, sound: 'default' },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(Math.max(reminderAt, Date.now()+1000)), channelId: CHANNEL },
    });
    ledger[ledgerId] = item.departureMs;
  }
  if (before !== JSON.stringify(ledger)) await SecureStore.setItemAsync(key, JSON.stringify(ledger));
}

export function useTripReminders(account: string | null, candidates: ReminderCandidate[] | null) {
  const [saved, setSaved] = useState<{ account: string; preferences: Preferences } | null>(null);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  const [foreground,setForeground] = useState(0);
  const preferences = saved?.account === account ? saved.preferences : DEFAULTS;
  const ready = !!account && saved?.account === account;
  const candidateKey = JSON.stringify(candidates);

  useEffect(() => {
    let alive = true;
    setError('');
    if (!account) { setSaved(null); return; }
    SecureStore.getItemAsync(storageKey(account)).then(raw => {
      let value = DEFAULTS;
      if (raw) {
        const stored = JSON.parse(raw) as Preferences;
        if (typeof stored.enabled === 'boolean' && Number.isInteger(stored.minutes) && stored.minutes >= 1 && stored.minutes <= 1440) value = stored;
      }
      if (alive) setSaved({ account, preferences: value });
    }).catch(() => { if (alive) setSaved({ account, preferences: DEFAULTS }); });
    return () => { alive = false; };
  }, [account]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => { if (state==='active') setForeground(n=>n+1); });
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    if (!account || !ready) return;
    let alive = true;
    void enqueue(async () => {
      if (!alive) return;
      await reconcile(account, preferences, JSON.parse(candidateKey));
    }).then(() => { if (alive) setError(''); }).catch(() => { if (alive) setError('Không thể cập nhật thông báo nhắc chuyến.'); });
    return () => { alive=false; };
  }, [account,ready,preferences.enabled,preferences.minutes,candidateKey,foreground]);

  async function update(next: Preferences) {
    if (!account || !ready || busy) return;
    setBusy(true);
    try {
      if (next.enabled && !preferences.enabled && !(await requestPermission())) {
        Alert.alert('Thông báo', 'Cho phép thông báo trong cài đặt điện thoại để nhận nhắc chuyến.');
        return;
      }
      await SecureStore.setItemAsync(storageKey(account), JSON.stringify(next));
      setSaved({ account, preferences: next });
    } catch {
      Alert.alert('Thông báo', 'Không thể lưu cài đặt nhắc chuyến.');
    } finally { setBusy(false); }
  }
  return { preferences, ready, busy, error, update };
}
export type ReminderSettings = ReturnType<typeof useTripReminders>;
