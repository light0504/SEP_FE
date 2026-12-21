import {useEffect, useState} from 'react';
import {ApiError, type AdminGet, type AdminWrite} from '../services/apiClient';
import type {ApiRoute} from '../types/transport';
import {placeStop, readGeometry, validateStops, readRoutePath, type RoutePath} from '../services/trackingGeometry';
import TrackingMap from './TrackingMap';
import Modal from './Modal';

const emptyPath = (): RoutePath => ({points: [], stops: [], defaultSpeedKph: 25});

export default function RoutePathEditor({request, write}: {request: AdminGet; write: AdminWrite}) {
  const [routes, setRoutes] = useState<ApiRoute[]>([]);
  const [id, setId] = useState(0);
  const [path, setPath] = useState<RoutePath>(emptyPath);
  const [raw, setRaw] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [drawing, setDrawing] = useState(true);
  const [picking, setPicking] = useState<number|null>(null);
  const [resetOpen, setResetOpen] = useState(false);
  const [fit, setFit] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const [loadError, setLoadError] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    const c = new AbortController();
    request<ApiRoute[]>('/admin/routes', c.signal).then(rows => {
      if (!c.signal.aborted) {setRoutes(rows); setId(rows[0]?.routeId ?? 0); if (!rows.length) setLoading(false);}
    }).catch(e => {if (!c.signal.aborted) {setLoadError(e instanceof Error ? e.message : 'Không tải được tuyến.'); setLoading(false);}});
    return () => c.abort();
  }, [request]);

  useEffect(() => {
    if (!id) return;
    const c = new AbortController();
    setLoading(true); setLoaded(false); setPicking(null); setError(''); setLoadError(''); setNotice('');
    setPath(emptyPath()); setRaw('');
    request<RoutePath|null>('/admin/tracking/routes/' + id, c.signal).catch(e => {
      // Older routes have no GPS geometry yet. The first save creates it with PUT.
      if (e instanceof ApiError && e.status === 404) return null;
      throw e;
    }).then(value => {
      if (c.signal.aborted) return;
      const next = readRoutePath(value);
      setPath(next); setRaw(next.points.map(p => p.join(',')).join('\n'));
      setLoaded(true); setDrawing(true); setFit(v => v + 1);
    }).catch(e => {if (!c.signal.aborted) setLoadError(e instanceof Error ? e.message : 'Không tải được đường đi.');})
      .finally(() => {if (!c.signal.aborted) setLoading(false);});
    return () => c.abort();
  }, [id, request, attempt]);

  const route = routes.find(r => r.routeId === id);
  const disabled = loading || saving || !loaded || !route;
  const indexOf = (stopId: number, i: number) => path.stops.find(s => s.stopId === stopId)?.pointIndex
    ?? (i === 0 ? 0 : i === (route?.stops.length ?? 0) - 1 ? path.points.length - 1 : -1);

  function changePoints(points: [number, number][]) {
    setPath(old => ({...old, points, stops: old.stops.filter(s => s.pointIndex < points.length)}));
    setRaw(points.map(p => p.join(',')).join('\n')); setNotice('');
  }
  function clickPoint(point: [number, number]) {
    if (disabled) return;
    setError(''); setNotice('');
    if (picking === null) {
      if (path.points.length >= 10000) {setError('Đường đi tối đa 10.000 điểm.'); return;}
      changePoints([...path.points, point]); return;
    }
    const chosen = placeStop(path.points, point);
    if (!chosen) {setError('Chọn vị trí gần đường đi đã vẽ.'); return;}
    setPath(old => ({...old, points: chosen.points, stops: [
      ...old.stops.filter(s => s.stopId !== picking).map(s => ({...s, pointIndex: s.pointIndex + (chosen.inserted && s.pointIndex >= chosen.index ? 1 : 0)})),
      {stopId: picking, pointIndex: chosen.index},
    ]}));
    setRaw(chosen.points.map(p => p.join(',')).join('\n')); setPicking(null);
  }
  async function save() {
    if (disabled || !route) return;
    setError(''); setNotice('');
    const data = {...path, stops: route.stops.map((s, i) => ({stopId: s.stopId, pointIndex: indexOf(s.stopId, i)}))};
    const validation = validateStops(path.points.length, data.stops, path.defaultSpeedKph);
    if (validation) {setError(validation); return;}
    setSaving(true);
    try {await write('PUT', '/admin/tracking/routes/' + id, data); setPath(data); setNotice('Đã lưu đường đi.');}
    catch (e) {setError(e instanceof Error ? e.message : 'Không thể lưu đường đi.');}
    finally {setSaving(false);}
  }

  return <div className="panel" style={{padding: 20, display: 'grid', gap: 16}}>
    <select aria-label="Tuyến xe" value={id} disabled={loading || saving} onChange={e => setId(Number(e.target.value))}>
      {routes.map(r => <option value={r.routeId} key={r.routeId}>{r.name}</option>)}
    </select>
    {loading ? <p role="status">Đang tải đường đi…</p> : null}
    {loadError ? <div role="alert" className="error">{loadError}{id ? <button className="btn" onClick={() => setAttempt(v => v + 1)}>Tải lại đường đi</button> : null}</div> : null}
    {!loading && !routes.length && !loadError ? <p>Chưa có tuyến xe.</p> : null}
    <div className="op-toolbar">
      <button type="button" className={drawing && picking === null ? 'btn btn-primary' : 'btn'} aria-pressed={drawing && picking === null} disabled={disabled} onClick={() => {setDrawing(true); setPicking(null);}}>Vẽ đường</button>
      <button type="button" className={!drawing && picking === null ? 'btn btn-primary' : 'btn'} aria-pressed={!drawing && picking === null} disabled={disabled} onClick={() => {setDrawing(false); setPicking(null);}}>Di chuyển bản đồ</button>
      <button className="btn" disabled={disabled} onClick={() => setResetOpen(true)}>Vẽ lại tuyến</button>
      <button className="btn" disabled={disabled || !path.points.length} onClick={() => setFit(v => v + 1)}>Xem toàn tuyến</button>
      <button className="btn" disabled={disabled || !path.points.length} onClick={() => changePoints(path.points.slice(0, -1))}>Bỏ điểm cuối</button>
      <span>{path.points.length} điểm đường đi</span>
    </div>
    {picking !== null ? <p>Chọn bến {route?.stops.find(s => s.stopId === picking)?.name} trên đường đi. <button className="btn" onClick={() => setPicking(null)}>Hủy chọn</button></p> : null}
    <TrackingMap points={path.points} viewKey={'route-' + id + '-' + fit}
      markers={route?.stops.map((s, i) => ({name: s.name, pointIndex: indexOf(s.stopId, i)}))}
      onPoint={!disabled && (drawing || picking !== null) ? clickPoint : undefined}/>
    <label>Tọa độ vĩ độ, kinh độ hoặc GeoJSON<textarea rows={5} value={raw} disabled={disabled} onChange={e => setRaw(e.target.value)}/></label>
    <button className="btn" disabled={disabled} onClick={() => {
      try {const points = readGeometry(raw); setPath(p => ({...p, points, stops: []})); setRaw(points.map(p => p.join(',')).join('\n')); setPicking(null); setError(''); setNotice(''); setFit(v => v + 1);}
      catch (e) {setError(e instanceof Error ? e.message : 'Tọa độ không hợp lệ.');}
    }}>Áp dụng tọa độ</button>
    <table className="data-table"><thead><tr><th>Điểm dừng</th><th>Điểm trên đường đi</th></tr></thead><tbody>
      {route?.stops.map((s, i) => <tr key={s.stopId}><td>{s.name}<button type="button" className="btn" disabled={disabled || path.points.length < 2} onClick={() => setPicking(s.stopId)}>Chọn trên bản đồ</button></td><td>
        <input aria-label={'Vị trí ' + s.name} type="number" min={1} max={path.points.length} disabled={disabled || !path.points.length} value={indexOf(s.stopId, i) + 1}
          onChange={e => {const pointIndex = Number(e.target.value) - 1; setPath(p => ({...p, stops: [...p.stops.filter(v => v.stopId !== s.stopId), {stopId: s.stopId, pointIndex}]})); setNotice('');}}/>
      </td></tr>)}
    </tbody></table>
    <label>Vận tốc dự phòng (km/h)<input type="number" min={5} max={80} disabled={disabled} value={path.defaultSpeedKph} onChange={e => setPath(p => ({...p, defaultSpeedKph: Number(e.target.value)}))}/></label>
    {error ? <p role="alert" className="error">{error}</p> : null}
    {notice ? <p role="status">{notice}</p> : null}
    <button className="btn btn-primary" disabled={disabled} onClick={() => void save()}>{saving ? 'Đang lưu…' : 'Lưu đường đi'}</button>
    {resetOpen ? <Modal title="Vẽ lại tuyến?" busy={saving} onClose={() => setResetOpen(false)}><div className="modal-actions">
      <button className="secondary-button" onClick={() => setResetOpen(false)}>Hủy</button>
      <button className="primary-button" onClick={() => {setPath(p => ({...p, points: [], stops: []})); setRaw(''); setPicking(null); setDrawing(true); setError(''); setNotice(''); setFit(v => v + 1); setResetOpen(false);}}>Vẽ lại</button>
    </div></Modal> : null}
  </div>;
}
