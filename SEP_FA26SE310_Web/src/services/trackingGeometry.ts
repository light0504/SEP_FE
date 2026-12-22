export type Coordinate=[number,number];
export function formatCoordinates(points: Coordinate[]): string {
  return points.map(point => point.join(', ')).join('\n');
}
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

export function distanceMeters(a: Coordinate, b: Coordinate): number {
  return Math.hypot((a[0]-b[0])*111320,(a[1]-b[1])*111320*Math.cos(b[0]*Math.PI/180));
}

export function directionDegrees(from:Coordinate,to:Coordinate):number {
  const radians=Math.PI/180,lat1=from[0]*radians,lat2=to[0]*radians,lon=(to[1]-from[1])*radians;
  const y=Math.sin(lon)*Math.cos(lat2),x=Math.cos(lat1)*Math.sin(lat2)-Math.sin(lat1)*Math.cos(lat2)*Math.cos(lon);
  return Math.round(Math.atan2(y,x)/radians+360)%360;
}

export function projectOntoRoute(points: Coordinate[], p: Coordinate, tolerance: number) {
  if(points.length<2)return null;
  const x=111320*Math.cos(p[0]*Math.PI/180),y=111320;
  let best=-1,fraction=0,minimum=Infinity;
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i];
    const ax=(a[1]-p[1])*x,ay=(a[0]-p[0])*y,dx=(b[1]-a[1])*x,dy=(b[0]-a[0])*y;
    const den=dx*dx+dy*dy,t=den?Math.max(0,Math.min(1,-(ax*dx+ay*dy)/den)):0;
    const off=Math.hypot(ax+t*dx,ay+t*dy);
    if(off<minimum){minimum=off;best=i;fraction=t;}
  }
  if(best<0||minimum>tolerance)return null;
  const a=points[best-1],b=points[best];
  const point: Coordinate=[a[0]+(b[0]-a[0])*fraction,a[1]+(b[1]-a[1])*fraction];
  return {point,index:best,fraction,distance:minimum};
}

const INITIAL_MATCH_METERS=35;
const LEAVE_METERS=45;
const REJOIN_METERS=25;
const HOLD_METERS=70;
type Projection=NonNullable<ReturnType<typeof projectOntoRoute>>;
export type DisplaySample={point:Coordinate;matched:boolean};

type ProjectedSample=DisplaySample&{projection?:Projection};
export function matchTraceDetails(route: Coordinate[], trace: Coordinate[]): {paths:Coordinate[][];samples:DisplaySample[]} {
  if(!trace.length)return {paths:[],samples:[]};
  if(route.length<2)return {paths:[trace],samples:trace.map(point=>({point,matched:false}))};
  const projections=trace.map(point=>projectOntoRoute(route,point,Infinity)!);
  const samples:ProjectedSample[]=[];
  const snapped=(index:number):ProjectedSample=>({point:projections[index].point,matched:true,projection:projections[index]});
  const raw=(index:number):ProjectedSample=>({point:trace[index],matched:false});
  let matched=projections[0].distance<=INITIAL_MATCH_METERS;
  let outside=-1,inside=-1;
  for(let i=0;i<trace.length;i++){
    const projection=projections[i];
    if(matched){
      if(projection.distance<=LEAVE_METERS){outside=-1;samples.push(snapped(i));}
      else if(outside>=0){
        samples[outside]=raw(outside);samples.push(raw(i));matched=false;outside=-1;
      }else{
        outside=i;
        // An isolated bad fix should not draw a spike across the road.
        samples.push(projection.distance<=HOLD_METERS?snapped(i):samples[i-1]??raw(i));
      }
    }else if(projection.distance<=REJOIN_METERS){
      if(inside>=0){samples[inside]=snapped(inside);samples.push(snapped(i));matched=true;inside=-1;}
      else{inside=i;samples.push(raw(i));}
    }else{inside=-1;samples.push(raw(i));}
  }
  const length=[0];
  for(let i=1;i<route.length;i++)length.push(length[i-1]+distanceMeters(route[i-1],route[i]));
  const progress=(match:Projection)=>length[match.index-1]+match.fraction*(length[match.index]-length[match.index-1]);
  const paths:Coordinate[][]=[];
  let path:Coordinate[]=[];
  for(let i=0;i<samples.length;i++){
    const current=samples[i].projection,previous=samples[i-1]?.projection;
    if(previous&&current&&previous.index!==current.index){
      const direct=distanceMeters(previous.point,current.point);
      const along=Math.abs(progress(current)-progress(previous));
      // Follow intervening vertices in either direction, but do not bridge unrelated
      // portions of a looping route with a fictitious straight line.
      if(along<=Math.max(80,direct*2+30)){
        const from=previous.index,to=current.index;
        if(from<to)path.push(...route.slice(from,to));
        else path.push(...route.slice(to,from).reverse());
      }else if(path.length){paths.push(path);path=[];}
    }
    path.push(samples[i].point);
  }
  if(path.length)paths.push(path);
  return {paths,samples};
}

export function matchTrace(route:Coordinate[],trace:Coordinate[]):Coordinate[]{
  return matchTraceDetails(route,trace).paths.flat();
}

export function deviationSpans(samples:DisplaySample[]):{start:number;end:number}[]{
  const spans:{start:number;end:number}[]=[];
  let start=-1;
  for(let i=0;i<samples.length;i++){
    if(!samples[i].matched&&start<0)start=i;
    if(samples[i].matched&&start>=0){spans.push({start,end:i-1});start=-1;}
  }
  if(start>=0)spans.push({start,end:samples.length-1});
  return spans;
}

export function placeStop(points:Coordinate[],p:Coordinate):{points:Coordinate[];index:number;inserted:boolean}|null{
  const match=projectOntoRoute(points,p,200);
  if(!match)return null;
  const {index,fraction,point}=match;
  if(fraction<=.001)return {points,index:index-1,inserted:false};
  if(fraction>=.999)return {points,index,inserted:false};
  if(points.length>=10000)return null;
  return {points:[...points.slice(0,index),point,...points.slice(index)],index,inserted:true};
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
