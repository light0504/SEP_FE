import {lazy,Suspense,useState} from 'react'
import type {AdminGet,AdminWrite} from '../services/apiClient'
import type {ApiRoute,StopInfo,TransportState,TransportStatus} from '../types/transport'
import {dateLabel,todayVN} from '../utils/calendar'
import TransportResourceForm from './TransportResourceForm'
import TransportStatusDialog,{type TransportTarget} from './TransportStatusDialog'
import '../styles/transportDirectory.css'

const RoutePathEditor=lazy(()=>import('./RoutePathEditor'))

export default function TransportDirectory({routes,stops,request,write,loading,error,onReload}:{routes:ApiRoute[];stops:StopInfo[];request:AdminGet;write:AdminWrite;loading:boolean;error:string;onReload:()=>void}){
  const [kind,setKind]=useState<'routes'|'stops'>('routes'),[filter,setFilter]=useState('visible'),[page,setPage]=useState(0),[busy,setBusy]=useState(false),[notice,setNotice]=useState('')
  const [editor,setEditor]=useState<{kind:'routes'|'stops';item?:ApiRoute|StopInfo}|null>(null),[target,setTarget]=useState<TransportTarget|null>(null)
  const [pathRouteId,setPathRouteId]=useState<number|null>(null)
  const pathRoute=routes.find(route=>route.routeId===pathRouteId)
  const stateLabel=(item:TransportState)=>item.status==='PAUSED'?'Tạm dừng'+(item.effectiveFrom?' từ '+dateLabel(item.effectiveFrom):''):item.status==='DELETED'?(item.effectiveFrom&&item.effectiveFrom>todayVN()?'Xóa từ '+dateLabel(item.effectiveFrom):'Đã xóa'):'Hoạt động'
  function visible(item:TransportState){if(filter==='all')return true;if(filter==='visible')return item.status!=='DELETED'||!!item.effectiveFrom&&item.effectiveFrom>todayVN();return item.status===filter}
  const rows:(ApiRoute|StopInfo)[]=(kind==='routes'?routes:stops).filter(visible)
  const pages=Math.max(1,Math.ceil(rows.length/10)),currentPage=Math.min(page,pages-1)
  function saved(){setEditor(null);setTarget(null);setNotice('Đã cập nhật');onReload();window.dispatchEvent(new Event('fbus:schedule-updated'))}
  function status(item:ApiRoute|StopInfo,value:TransportStatus){setNotice('');setTarget({kind,id:'routeId' in item?item.routeId:item.stopId,name:item.name,status:value})}
  const actions=(item:ApiRoute|StopInfo)=><div className="resource-actions"><button type="button" className="secondary-button" disabled={busy} aria-label={'Chỉnh sửa '+item.name} onClick={()=>{setNotice('');setEditor({kind,item})}}>Chỉnh sửa</button>
    <button type="button" className="secondary-button" disabled={busy} aria-label={(item.status==='ACTIVE'||!item.status?'Tạm dừng ':'Hoạt động ')+item.name} onClick={()=>status(item,item.status==='ACTIVE'||!item.status?'PAUSED':'ACTIVE')}>{item.status==='ACTIVE'||!item.status?'Tạm dừng':'Hoạt động'}</button>
    {'routeId' in item&&item.status!=='DELETED'&&<button type="button" className="secondary-button" disabled={busy} onClick={()=>setPathRouteId(item.routeId)}>Đường đi</button>}
    {item.status!=='DELETED'&&<button type="button" className="resource-delete-link" disabled={busy} aria-label={'Xóa '+item.name} onClick={()=>status(item,'DELETED')}>Xóa</button>}
  </div>
  if(pathRoute)return <section className="tracking-workspace">
    <div className="operation-toolbar"><button className="secondary-button" onClick={()=>setPathRouteId(null)}>Quay lại tuyến xe</button></div>
    <Suspense fallback={<p role="status">Đang tải…</p>}><RoutePathEditor key={pathRoute.routeId} route={pathRoute} request={request} write={write}/></Suspense>
  </section>
  return <>
    <div className="operation-toolbar"><button className="secondary-button" disabled={loading||busy} onClick={onReload}>Tải lại</button><div><button className="secondary-button" disabled={loading||busy||!!error} onClick={()=>setEditor({kind:'stops'})}>Thêm điểm dừng</button><button className="primary-button" disabled={loading||busy||stops.length<2||!!error} onClick={()=>setEditor({kind:'routes'})}>Tạo tuyến</button></div></div>
    {notice&&<p role="status" className="operation-notice">{notice}</p>}{error&&<p role="alert" className="operation-error">{error}</p>}
    <div className="resource-filters"><div className="resource-tabs" role="group" aria-label="Danh mục vận hành"><button type="button" aria-pressed={kind==='routes'} disabled={busy} onClick={()=>{setKind('routes');setPage(0)}}>Tuyến xe</button><button type="button" aria-pressed={kind==='stops'} disabled={busy} onClick={()=>{setKind('stops');setPage(0)}}>Điểm dừng</button></div><label>Trạng thái<select value={filter} disabled={busy} onChange={event=>{setFilter(event.target.value);setPage(0)}}><option value="visible">Đang quản lý</option><option value="all">Tất cả</option><option value="PAUSED">Tạm dừng</option><option value="DELETED">Đã xóa</option></select></label></div>
    {loading?<section className="panel users-message" role="status">Đang tải…</section>:!rows.length?<section className="panel users-message">Không có dữ liệu.</section>:kind==='routes'?<section className="route-grid">{(rows.slice(currentPage*10,(currentPage+1)*10) as ApiRoute[]).map(route=><article className="panel route-card" key={route.routeId}>
      <div className="resource-heading"><span className="route-code">{route.routeCode}</span><span className={'resource-state resource-'+(route.status??'ACTIVE').toLowerCase()}>{stateLabel(route)}</span></div><h2>{route.name}</h2>
      <div className="stop-list">{route.stops.map((stop,index)=><div className="stop" key={stop.stopId}><span className={'stop-dot '+(index===0?'start':index===route.stops.length-1?'end':'')}/><span>{stop.name}</span></div>)}</div>{actions(route)}
    </article>)}</section>:<section className="panel resource-stop-table"><div className="table-wrap"><table><thead><tr><th>Mã</th><th>Điểm dừng</th><th>Địa chỉ</th><th>Trạng thái</th><th>Thao tác</th></tr></thead><tbody>{(rows.slice(currentPage*10,(currentPage+1)*10) as StopInfo[]).map(stop=><tr key={stop.stopId}><td>{stop.stopCode}</td><th scope="row">{stop.name}</th><td>{stop.address}</td><td><span className={'resource-state resource-'+(stop.status??'ACTIVE').toLowerCase()}>{stateLabel(stop)}</span></td><td>{actions(stop)}</td></tr>)}</tbody></table></div></section>}
    {pages>1&&<div className="resource-pagination"><button className="secondary-button" disabled={!currentPage||busy} onClick={()=>setPage(currentPage-1)}>Trước</button><span>Trang {currentPage+1}/{pages}</span><button className="secondary-button" disabled={currentPage+1>=pages||busy} onClick={()=>setPage(currentPage+1)}>Sau</button></div>}
    {editor&&<TransportResourceForm key={editor.kind+('routeId' in (editor.item??{})?(editor.item as ApiRoute).routeId:'stopId' in (editor.item??{})?(editor.item as StopInfo).stopId:'new')} {...editor} stops={stops} write={write} onBusy={setBusy} onClose={()=>setEditor(null)} onSaved={saved}/>}
    {target&&<TransportStatusDialog target={target} request={request} write={write} onBusy={setBusy} onClose={()=>setTarget(null)} onSaved={saved}/>}
  </>
}
