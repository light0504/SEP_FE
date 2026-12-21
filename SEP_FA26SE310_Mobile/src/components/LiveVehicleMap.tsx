import React,{useEffect,useRef,useState} from 'react';
import {Linking,Text,TurboModuleRegistry,View} from 'react-native';
import type {WebView as WebViewInstance} from 'react-native-webview';
import type {TrackingMapProps} from '../types/tracking';
import {TRACKING_MAP_HTML} from '../utils/trackingMapHtml';
declare function require(name:string):typeof import('react-native-webview');
export function LiveVehicleMap({position,geometry,stale}:TrackingMapProps){
 const ref=useRef<WebViewInstance<object>>(null);
 const [WebView]=useState(()=>{try{if(!TurboModuleRegistry.get('RNCWebViewModule'))return null;return require('react-native-webview').WebView;}catch{return null;}});
 const send=()=>{const data=JSON.stringify({type:'fbus-tracking',position,geometry,stale});ref.current?.injectJavaScript(`window.pendingTracking=${data};if(window.setTracking)window.setTracking(window.pendingTracking);true;`);};
 useEffect(send,[position,geometry,stale]);
 if(!WebView)return <Text>Cập nhật ứng dụng để xem bản đồ tại đây.</Text>;
 return <View style={{height:320,borderRadius:12,overflow:'hidden'}}><WebView<object> ref={ref} source={{html:TRACKING_MAP_HTML,baseUrl:'https://unpkg.com'}} originWhitelist={['https://*','about:blank']} javaScriptEnabled mixedContentMode="never" setSupportMultipleWindows={false} onMessage={e=>{if(e.nativeEvent.data==='ready')send();}} onLoadEnd={send} onShouldStartLoadWithRequest={r=>{if(r.url.startsWith('https://www.openstreetmap.org/')){void Linking.openURL(r.url).catch(()=>undefined);return false;}return r.url==='about:blank'||r.url==='https://unpkg.com'||r.url.startsWith('https://unpkg.com/');}}/></View>;
}
