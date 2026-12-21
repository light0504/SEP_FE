import React,{useEffect,useRef} from 'react';
import type {TrackingMapProps} from '../types/tracking';
import {TRACKING_MAP_HTML} from '../utils/trackingMapHtml';
export function LiveVehicleMap({position,geometry,stale}:TrackingMapProps){
 const ref=useRef<HTMLIFrameElement>(null);const send=()=>ref.current?.contentWindow?.postMessage({type:'fbus-tracking',position,geometry,stale},'*');
 useEffect(send,[position,geometry,stale]);
 return <iframe ref={ref} title="Vị trí xe" srcDoc={TRACKING_MAP_HTML} sandbox="allow-scripts" onLoad={send} style={{height:320,width:'100%',border:0,borderRadius:12}}/>;
}
