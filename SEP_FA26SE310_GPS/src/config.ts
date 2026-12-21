import Constants from 'expo-constants';
declare const process:{env:{EXPO_PUBLIC_API_BASE_URL?:string;EXPO_PUBLIC_TRACKING_BASE_URL?:string}};
const host=Constants.expoConfig?.hostUri?.split(':')[0]??'localhost';
function base(value:string|undefined,port:number,suffix='',fallback=''){return (value==='local'?`http://${host}:${port}${suffix}`:value?.trim()||fallback).replace(/\/$/,'');}
export const API=base(process.env.EXPO_PUBLIC_API_BASE_URL,8080,'/api','https://capstoneproject-be-6cn5.onrender.com/api');
export const TRACKING=base(process.env.EXPO_PUBLIC_TRACKING_BASE_URL,8090,'','https://seatchain-tracking.onrender.com');
export async function request(baseUrl:string,path:string,method='GET',token?:string,body?:unknown){
 if(!baseUrl)throw new Error('Chưa cấu hình máy chủ GPS.');
 const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),15000);
 let response:Response;try{response=await fetch(baseUrl+path,{method,headers:{'Content-Type':'application/json',...(token?{'X-Tracking-Token':token}:{})},body:body===undefined?undefined:JSON.stringify(body),signal:controller.signal});}catch{throw new Error('Không thể kết nối máy chủ GPS. Vui lòng thử lại.');}finally{clearTimeout(timer);}
 const value=await response.json().catch(()=>null);
 if(!response.ok){const message=response.status===401?(path==='/tracking/exchange'?'Mã kết nối đã hết hạn hoặc đã sử dụng.':'Phiên GPS không hợp lệ hoặc đã hết hạn.'):response.status===403?'Bạn không còn quyền theo dõi chuyến này.':response.status===410?'Chuyến hoặc phiên GPS đã kết thúc.':value?.message??'Không thể kết nối máy chủ.';const e=new Error(message) as Error&{status:number};e.status=response.status;throw e;}
 return value;
}
