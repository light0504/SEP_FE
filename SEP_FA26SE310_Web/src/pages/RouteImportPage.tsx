import {useState} from 'react';
import TrackingMap from '../components/TrackingMap';
import {distanceMeters, formatCoordinates, readGeometry, type Coordinate} from '../services/trackingGeometry';

type Guide = {afterStopIndex:number;coordinate:Coordinate};
type ImportedRoute = {
  stops:{name:string;coordinate:Coordinate;snappedCoordinate:Coordinate;snapDistanceMeters:number}[];
  points:Coordinate[];
  distanceMeters:number;
  mode?:'driving';
  sourceUrl?:string;
};

export default function RouteImportPage(){
  const [url,setUrl]=useState(''),[raw,setRaw]=useState('');
  const [result,setResult]=useState<ImportedRoute|null>(null);
  const [error,setError]=useState(''),[loading,setLoading]=useState(false),[version,setVersion]=useState(0);
  const [focusedVertex,setFocusedVertex]=useState<number|null>(null);
  const [guides,setGuides]=useState<Guide[]>([]),[leg,setLeg]=useState(0),[picking,setPicking]=useState(false),[guidesDirty,setGuidesDirty]=useState(false);

  async function loadRoute(sourceUrl:string, addedGuides:Guide[]){
    setLoading(true);setError('');setFocusedVertex(null);setPicking(false);
    try{
      const params=new URLSearchParams({url:sourceUrl,guides:JSON.stringify(addedGuides)});
      const response=await fetch('/__route-import?'+params);
      const data=await response.json();
      if(!response.ok)throw new Error(data.message);
      setResult({...data,sourceUrl});setGuidesDirty(false);setVersion(v=>v+1);
    }catch(e){setError(e instanceof Error?e.message:'Không thể import tuyến đường.');}
    finally{setLoading(false);}
  }

  function submit(event:React.FormEvent){
    event.preventDefault();setResult(null);setGuides([]);setGuidesDirty(false);setLeg(0);
    void loadRoute(url,[]);
  }

  function previewCoordinates(){
    setError('');setFocusedVertex(null);setPicking(false);
    try{
      const points=readGeometry(raw);
      const length=points.slice(1).reduce((sum,point,index)=>sum+distanceMeters(points[index],point),0);
      setResult({points,stops:[],distanceMeters:length});setGuides([]);setGuidesDirty(false);setVersion(v=>v+1);
    }catch(e){setError(e instanceof Error?e.message:'Tọa độ không hợp lệ.');}
  }

  let previous=0;
  const markers=result?.stops.map((stop,stopIndex)=>{
    if(stopIndex===0)return {name:stop.name,pointIndex:0};
    if(stopIndex===result.stops.length-1)return {name:stop.name,pointIndex:result.points.length-1};
    let index=previous,min=Infinity;
    for(let i=previous;i<result.points.length;i++){
      const d=distanceMeters(stop.snappedCoordinate,result.points[i]);
      if(d<min){min=d;index=i;}
    }
    previous=index;
    return {name:stop.name,pointIndex:index};
  })??[];
  const extraPoints=[...(result?.stops.filter(stop=>stop.snapDistanceMeters>1).map(stop=>({name:`Vị trí Google: ${stop.name}`,coordinate:stop.coordinate,connectedTo:stop.snappedCoordinate}))??[]),
    ...guides.map((guide,index)=>({name:`Điểm bổ sung ${index+1}`,coordinate:guide.coordinate}))];
  const maxGuides=25-(result?.stops.length??0);
  return <main className="tracking-workspace" style={{maxWidth:1150,margin:'32px auto',padding:20}}>
    <h1>Import tuyến đường Google Maps</h1>
    <form className="panel" style={{display:'grid',gap:12,padding:20}} onSubmit={submit}>
      <label>Liên kết chỉ đường<input type="text" inputMode="url" required value={url} onChange={e=>setUrl(e.target.value)} placeholder="https://maps.app.goo.gl/…"/></label>

      <button type="submit" className="btn btn-primary" disabled={loading}>{loading?'Đang import…':'Import'}</button>
      <details><summary>Nhập tọa độ đường đi</summary><label>Tọa độ (vĩ độ, kinh độ)<textarea rows={5} value={raw} onChange={e=>setRaw(e.target.value)} placeholder={'10.8445959, 106.782386\n10.844923, 106.7882144'}/></label><button type="button" className="btn" disabled={loading} onClick={previewCoordinates}>Hiển thị tọa độ</button></details>
      {error&&<p role="alert" className="error">{error}</p>}
    </form>
    {result&&<section className="panel" style={{display:'grid',gap:16,padding:20}}>
      <strong>{result.mode?'Ô tô · ':''}{(result.distanceMeters/1000).toFixed(2)} km · {result.points.length} tọa độ{result.mode?` · ${result.stops.length} điểm đi qua`:''}</strong>
      {result.sourceUrl&&<p>Đường đi được dựng lại bằng OpenStreetMap. Đoạn đường có thể khác tuyến Google đã chọn.</p>}
      {result.sourceUrl&&<div className="op-toolbar">
        <label>Chặng cần chỉnh<select value={leg} disabled={loading} onChange={e=>{setLeg(Number(e.target.value));setPicking(false);}}>{result.stops.slice(0,-1).map((_,index)=><option value={index} key={index}>Điểm {index+1} → {index+2}</option>)}</select></label>
        <button type="button" className={picking?'btn btn-primary':'btn'} disabled={loading||guides.length>=maxGuides} onClick={()=>setPicking(v=>!v)}>{picking?'Dừng thêm điểm':'Thêm điểm dẫn đường'}</button>
        <button type="button" className="btn btn-primary" disabled={loading} onClick={()=>void loadRoute(result.sourceUrl!,guides)}>{loading?'Đang tính…':'Tính lại tuyến'}</button>
      </div>}
      {picking&&<p>Click vào đường xe cần đi qua theo thứ tự của chặng đang chọn.</p>}
      <TrackingMap points={result.points} markers={markers} extraPoints={extraPoints} focusedVertex={focusedVertex} viewKey={'import-'+version} onPoint={picking&&guides.length<maxGuides?coordinate=>{setGuides(g=>[...g,{afterStopIndex:leg,coordinate}]);setGuidesDirty(true);}:undefined}/>
      {guides.length>0&&<ol>{guides.map((guide,index)=><li key={index}>Chặng {guide.afterStopIndex+1} · {guide.coordinate.map(n=>n.toFixed(6)).join(', ')} <button type="button" className="btn" disabled={loading} onClick={()=>{setGuides(g=>g.filter((_,i)=>i!==index));setGuidesDirty(true);}}>Xóa</button></li>)}</ol>}
      {!!result.stops.length&&<ol>{result.stops.map((stop,index)=><li key={index}><button className="btn" type="button" onClick={()=>setFocusedVertex(markers[index].pointIndex)}>{stop.name}</button> · {stop.coordinate.map(n=>n.toFixed(6)).join(', ')}{stop.snapDistanceMeters>5?` · cách đường ${Math.round(stop.snapDistanceMeters)} m`:''}</li>)}</ol>}
      {guidesDirty&&<p role="status">Tính lại tuyến để cập nhật tọa độ theo điểm dẫn đường mới.</p>}
      <label>Tọa độ đường đi<textarea readOnly rows={5} value={formatCoordinates(result.points)}/></label>
      <button type="button" className="btn" disabled={loading||guidesDirty} onClick={()=>void navigator.clipboard.writeText(formatCoordinates(result.points)).catch(()=>setError('Không thể sao chép. Hãy chọn và sao chép tọa độ.'))}>Sao chép tọa độ</button>
    </section>}
  </main>;
}
