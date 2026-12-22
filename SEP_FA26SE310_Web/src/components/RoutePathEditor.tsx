import {useEffect, useRef, useState} from 'react';
import {ApiError, type AdminGet, type AdminWrite} from '../services/apiClient';
import type {ApiRoute} from '../types/transport';
import {placeStop, readGeometry, formatCoordinates, validateStops, readRoutePath, type RoutePath} from '../services/trackingGeometry';
import TrackingMap from './TrackingMap';
import Modal from './Modal';
import '../styles/tracking.css';

const emptyPath = (): RoutePath => ({points: [], stops: [], defaultSpeedKph: 25});

export default function RoutePathEditor({route, request, write}: {route: ApiRoute; request: AdminGet; write: AdminWrite}) {
  const id = route.routeId;
  const [path, setPath] = useState<RoutePath>(emptyPath);
  const [raw, setRaw] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [drawing, setDrawing] = useState(true);
  const [picking, setPicking] = useState<number|null>(null);
  const [focusedVertex, setFocusedVertex] = useState<number|null>(null);
  const mapSection=useRef<HTMLDivElement>(null);
  const [resetOpen, setResetOpen] = useState(false);
  const [fit, setFit] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const [loadError, setLoadError] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (!id) return;
    const c = new AbortController();
    setLoading(true); setLoaded(false); setPicking(null); setError(''); setLoadError(''); setNotice('');
    setPath(emptyPath()); setRaw('');
    request<RoutePath|null>('/admin/tracking/routes/' + id, c.signal).catch(e => {
      // Older routes have no GPS geometry yet. The first save creates it with PUT.
      if (e instanceof ApiError && e.status === 404) {
        if (!c.signal.aborted && e.message === 'API route not found') {
          setLoadError('Máy chủ chưa hỗ trợ cấu hình đường đi.');
        }
        return null;
      }
      throw e;
    }).then(value => {
      if (c.signal.aborted) return;
      const next = readRoutePath(value);
      setPath(next); setFocusedVertex(null); setRaw(formatCoordinates(next.points));
      setLoaded(true); setDrawing(true); setFit(v => v + 1);
    }).catch(e => {if (!c.signal.aborted) setLoadError(e instanceof Error ? e.message : 'Không tải được đường đi.');})
      .finally(() => {if (!c.signal.aborted) setLoading(false);});
    return () => c.abort();
  }, [id, request, attempt]);

  const disabled = loading || saving || !loaded;
  const indexOf = (stopId: number, i: number) => path.stops.find(s => s.stopId === stopId)?.pointIndex
    ?? (i === 0 ? 0 : i === route.stops.length - 1 ? path.points.length - 1 : -1);

  function changePoints(points: [number, number][]) {
    setPath(old => ({...old, points, stops: old.stops.filter(s => s.pointIndex < points.length)}));
    setRaw(formatCoordinates(points)); setNotice('');
  }
  function selectVertex(stopId: number, pointIndex: number) {
    if(disabled || pointIndex<0 || pointIndex>=path.points.length)return;
    setPath(p => ({...p, stops: [...p.stops.filter(v => v.stopId !== stopId), {stopId, pointIndex}]}));
    setFocusedVertex(pointIndex);setPicking(null);setError('');setNotice('');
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
    setRaw(formatCoordinates(chosen.points)); setFocusedVertex(chosen.index); setPicking(null);
  }
  async function save() {
    if (disabled) return;
    setError(''); setNotice('');
    const data = {...path, stops: route.stops.map((s, i) => ({stopId: s.stopId, pointIndex: indexOf(s.stopId, i)}))};
    const validation = validateStops(path.points.length, data.stops, path.defaultSpeedKph);
    if (validation) {setError(validation); return;}
    setSaving(true);
    try {await write('PUT', '/admin/tracking/routes/' + id, data); setPath(data); setNotice('Đã lưu đường đi.');}
    catch (e) {
      setError(e instanceof ApiError && e.status === 404 && e.message === 'API route not found'
        ? 'Máy chủ chưa hỗ trợ lưu đường đi.'
        : e instanceof Error ? e.message : 'Không thể lưu đường đi.');
    }
    finally {setSaving(false);}
  }

  return <div className="panel" style={{padding: 20, display: 'grid', gap: 16}}>
    <strong>{route.name}</strong>
    {loading ? <p role="status">Đang tải đường đi…</p> : null}
    {loadError ? <div role="alert" className="error">{loadError}{id ? <button className="btn" onClick={() => setAttempt(v => v + 1)}>Tải lại đường đi</button> : null}</div> : null}
    <div className="op-toolbar">
      <button type="button" className={drawing && picking === null ? 'btn btn-primary' : 'btn'} aria-pressed={drawing && picking === null} disabled={disabled} onClick={() => {setDrawing(true); setPicking(null); setFocusedVertex(null);}}>Vẽ đường</button>
      <button type="button" className={!drawing && picking === null ? 'btn btn-primary' : 'btn'} aria-pressed={!drawing && picking === null} disabled={disabled} onClick={() => {setDrawing(false); setPicking(null);}}>Di chuyển bản đồ</button>
      <button className="btn" disabled={disabled} onClick={() => setResetOpen(true)}>Vẽ lại tuyến</button>
      <button className="btn" disabled={disabled || !path.points.length} onClick={() => setFit(v => v + 1)}>Xem toàn tuyến</button>
      <button className="btn" disabled={disabled || !path.points.length} onClick={() => changePoints(path.points.slice(0, -1))}>Bỏ điểm cuối</button>
      <span>{path.points.length} điểm đường đi</span>
    </div>
    {picking !== null ? <p>Chọn bến {route.stops.find(s => s.stopId === picking)?.name} trên đường đi. <button className="btn" onClick={() => setPicking(null)}>Hủy chọn</button></p> : null}
    <div ref={mapSection}><TrackingMap points={path.points} viewKey={'route-' + id + '-' + fit}
      markers={route.stops.map((s, i) => ({name: s.name, pointIndex: indexOf(s.stopId, i)}))}
      showVertices focusedVertex={focusedVertex} onVertex={picking!==null&&!disabled?index=>selectVertex(picking,index):undefined}
      onPoint={!disabled && (drawing || picking !== null) ? clickPoint : undefined}/></div>
    <details><summary>Nhập tọa độ hoặc GeoJSON</summary><label>Tọa độ vĩ độ, kinh độ hoặc GeoJSON<textarea rows={5} value={raw} disabled={disabled} onChange={e => setRaw(e.target.value)}/></label>
    <button className="btn" disabled={disabled} onClick={() => {
      try {const points = readGeometry(raw); setPath(p => ({...p, points, stops: []})); setFocusedVertex(null); setRaw(formatCoordinates(points)); setPicking(null); setError(''); setNotice(''); setFit(v => v + 1);}
      catch (e) {setError(e instanceof Error ? e.message : 'Tọa độ không hợp lệ.');}
    }}>Áp dụng tọa độ</button></details>
    <table className="data-table"><thead><tr><th>Điểm dừng</th><th>Điểm trên đường đi</th></tr></thead><tbody>
      {route.stops.map((s, i) => <tr key={s.stopId} className={picking===s.stopId?'tracking-stop-picking':undefined}><td>{s.name}<button type="button" className="btn" disabled={disabled || path.points.length < 2} onClick={() => {setPicking(s.stopId);setFocusedVertex(indexOf(s.stopId,i));mapSection.current?.scrollIntoView({block:'nearest',behavior:'smooth'});}}>Chọn trên bản đồ</button></td><td>
        <select className="tracking-coordinate-select" aria-label={'Vị trí ' + s.name} disabled={disabled || !path.points.length} value={indexOf(s.stopId, i)}
          onChange={e => selectVertex(s.stopId, Number(e.target.value))}>
          <option value={-1} disabled>Chọn điểm</option>
          {path.points.map((point,index)=><option value={index} key={index}>Điểm {index+1} · {point[0].toFixed(6)}, {point[1].toFixed(6)}</option>)}
        </select>
      </td></tr>)}
    </tbody></table>

    {error ? <p role="alert" className="error">{error}</p> : null}
    {notice ? <p role="status">{notice}</p> : null}
    <button className="btn btn-primary" disabled={disabled} onClick={() => void save()}>{saving ? 'Đang lưu…' : 'Lưu đường đi'}</button>
    {resetOpen ? <Modal title="Vẽ lại tuyến?" busy={saving} onClose={() => setResetOpen(false)}><div className="modal-actions">
      <button className="secondary-button" onClick={() => setResetOpen(false)}>Hủy</button>
      <button className="primary-button" onClick={() => {setPath(p => ({...p, points: [], stops: []})); setRaw(''); setPicking(null); setFocusedVertex(null); setDrawing(true); setError(''); setNotice(''); setFit(v => v + 1); setResetOpen(false);}}>Vẽ lại</button>
    </div></Modal> : null}
  </div>;
}
