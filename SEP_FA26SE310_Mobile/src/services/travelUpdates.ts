const listeners = new Set<() => void>();

export function subscribeTravelUpdates(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function emitTravelUpdate() {
  listeners.forEach(listener => listener());
}

export function notifyTravelUpdate(path: string) {
  const endpoint = path.split('?')[0];
  if (endpoint === '/student/bookings' || endpoint === '/lecturer/booking-plans'
    || /^\/student\/bookings\/\d+\/(?:cancel|check-in|boarding-qr\/check-in)$/.test(endpoint)
    || /^\/lecturer\/booking-plans\/\d+\//.test(endpoint)) {
    emitTravelUpdate();
  }
}
