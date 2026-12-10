import { useEffect, useState } from 'react';
import { useAppContext } from '../context/AppContext';
import { getStudentRoutes } from '../services/studentRouteService';
import type { StudentRoute } from '../types/studentRoutes';

export function useStudentRoutes() {
  const { authSession, apiGet } = useAppContext();
  const [routes, setRoutes] = useState<StudentRoute[]>([]);
  const [routeId, setRouteId] = useState<number | null>(null);
  const [routesLoading, setRoutesLoading] = useState(true);
  const [routesError, setRoutesError] = useState('');
  const [routesAttempt, setRoutesAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setRoutesLoading(true);
    setRoutesError('');
    if (!authSession) {
      setRoutes([]);
      setRouteId(null);
      setRoutesLoading(false);
      return () => controller.abort();
    }
    void getStudentRoutes(apiGet, controller.signal).then(data => {
      if (controller.signal.aborted) return;
      setRoutes(data);
      setRouteId(current => data.some(route => route.routeId === current) ? current : data[0]?.routeId ?? null);
    }).catch(error => {
      if (!controller.signal.aborted) setRoutesError(error instanceof Error ? error.message : 'Không thể tải tuyến xe.');
    }).finally(() => {
      if (!controller.signal.aborted) setRoutesLoading(false);
    });
    return () => controller.abort();
  }, [apiGet, !!authSession, routesAttempt]);

  const stops = routes.find(route => route.routeId === routeId)?.stops ?? [];
  const retryRoutes = () => {
    apiGet.invalidateCache?.('/student/routes');
    setRoutesAttempt(attempt => attempt + 1);
  };

  return {
    routes, routeId, selectRoute: setRouteId, routesLoading, routesError,
    stops,
    stopsLoading: routesLoading && routeId !== null,
    stopsError: '',
    retryRoutes,
    retryStops: retryRoutes,
  };
}
