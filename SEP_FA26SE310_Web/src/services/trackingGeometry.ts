export type Coordinate=[number,number];
export function readGeometry(text:string):Coordinate[]{
 let rows:unknown;
 const value=text.trim();if(value.startsWith('{')||value.startsWith('[')){
  let json;try{json=JSON.parse(value);}catch{throw Error('GeoJSON không hợp lệ.');}const geometry=json.type==='Feature'?json.geometry:json;
  if(!geometry)throw Error('GeoJSON không hợp lệ.');
  if(geometry.type==='LineString'&&!Array.isArray(geometry.coordinates))throw Error('GeoJSON không hợp lệ.');
  if(geometry.type==='LineString')rows=geometry.coordinates.map((p:unknown)=>{if(!Array.isArray(p)||p.length<2)throw Error('GeoJSON không hợp lệ.');return [p[1],p[0]];});
  else rows=json;
 }else rows=value.split(/\n/).filter(s=>s.trim()).map(s=>s.split(',').map(v=>v.trim()?Number(v):NaN));
 if(!Array.isArray(rows)||rows.length<2||rows.length>10000||rows.some(p=>!Array.isArray(p)||p.length!==2||!p.every(Number.isFinite)||Math.abs(p[0])>90||Math.abs(p[1])>180))throw Error('Nhập từ 2 đến 10.000 tọa độ vĩ độ, kinh độ hoặc GeoJSON LineString.');
 return rows as Coordinate[];
}
export function nearestPoint(points:Coordinate[],p:Coordinate):number{
 let best=-1,min=Infinity;for(let i=0;i<points.length;i++){const d=Math.hypot((points[i][0]-p[0])*111320,(points[i][1]-p[1])*111320*Math.cos(p[0]*Math.PI/180));if(d<min){best=i;min=d;}}
 return min<=200?best:-1;
}
export function validateStops(count:number,stops:{pointIndex:number}[],speed:number):string|null{
 if(count<2)return 'Đường đi cần ít nhất hai điểm.';
 if(!Number.isFinite(speed)||speed<5||speed>80)return 'Vận tốc dự phòng từ 5 đến 80 km/h.';
 let last=-1;for(const s of stops){if(!Number.isInteger(s.pointIndex)||s.pointIndex<=last||s.pointIndex>=count)return 'Chọn các bến theo đúng thứ tự trên đường đi.';last=s.pointIndex;}
 if(stops.length<2||stops[0].pointIndex!==0||stops.at(-1)?.pointIndex!==count-1)return 'Bến đầu và cuối phải ở hai đầu đường đi.';
 return null;
}

export function placeStop(points:Coordinate[],p:Coordinate):{points:Coordinate[];index:number;inserted:boolean}|null{
 if(points.length<2)return null;const x=111320*Math.cos(p[0]*Math.PI/180),y=111320;let best=-1,fraction=0,minimum=Infinity;
 for(let i=1;i<points.length;i++){const a=points[i-1],b=points[i],ax=(a[1]-p[1])*x,ay=(a[0]-p[0])*y,dx=(b[1]-a[1])*x,dy=(b[0]-a[0])*y,den=dx*dx+dy*dy,t=den?Math.max(0,Math.min(1,-(ax*dx+ay*dy)/den)):0,off=Math.hypot(ax+t*dx,ay+t*dy);if(off<minimum){minimum=off;best=i;fraction=t;}}
 if(best<0||minimum>200)return null;if(fraction<=.001)return {points,index:best-1,inserted:false};if(fraction>=.999)return {points,index:best,inserted:false};
 const a=points[best-1],b=points[best],snap:Coordinate=[a[0]+(b[0]-a[0])*fraction,a[1]+(b[1]-a[1])*fraction];if(points.length>=10000)return null;
 return {points:[...points.slice(0,best),snap,...points.slice(best)],index:best,inserted:true};
}

export interface RoutePath {points:Coordinate[];stops:{stopId:number;pointIndex:number}[];defaultSpeedKph:number}
export function readRoutePath(value:RoutePath|null):RoutePath {
 if(value===null)return {points:[],stops:[],defaultSpeedKph:25};
 if(!value||!Array.isArray(value.points)||!Array.isArray(value.stops))throw Error('Đường đi trả về không hợp lệ.');
 const points=readGeometry(JSON.stringify(value.points));
 if(value.stops.some(s=>!s||!Number.isSafeInteger(s.stopId)||s.stopId<1))throw Error('Điểm dừng trả về không hợp lệ.');
 const stops=value.stops.map(s=>({stopId:s.stopId,pointIndex:s.pointIndex}));
 const error=validateStops(points.length,stops,value.defaultSpeedKph);if(error)throw Error(error);
 return {points,stops,defaultSpeedKph:value.defaultSpeedKph};
}
