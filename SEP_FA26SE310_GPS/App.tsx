import React,{useEffect,useRef,useState} from 'react';
import {ActivityIndicator,AppState,Linking,NativeModules,ScrollView,StyleSheet,Text,TouchableOpacity,View} from 'react-native';
import {SafeAreaProvider,SafeAreaView} from 'react-native-safe-area-context';
import * as Network from 'expo-network';
import * as Location from 'expo-location';
import {companionState,status,syncCompanion,type CompanionState} from './src/tracking';
type State=Awaited<ReturnType<typeof status>>;
export default function App(){
 const [state,setState]=useState<State|null>(null),[peer,setPeer]=useState<CompanionState|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const alive=useRef(true),flight=useRef(false),returned=useRef<string|null>(null);
 async function sync(){
  if(flight.current||AppState.currentState!=='active')return;flight.current=true;if(alive.current)setBusy(true);
  try{
   const command=await companionState();if(alive.current)setPeer(command);
   await syncCompanion();const next=await status();if(alive.current){setState(next);setError('');}
   if(next.running&&command.tripId&&returned.current!==command.tripId){returned.current=command.tripId;await NativeModules.FBusCompanion.returnToDriver();}
  }catch(e){if(alive.current)setError(e instanceof Error?e.message:'Không thể đồng bộ GPS.');}
  finally{flight.current=false;if(alive.current){setBusy(false);void status().then(v=>{if(alive.current)setState(v)}).catch(()=>undefined);}}
 }
 useEffect(()=>{
  alive.current=true;void sync();const app=AppState.addEventListener('change',s=>{if(s==='active')void sync()});const net=Network.addNetworkStateListener(s=>{if(s.isConnected)void sync()});const timer=setInterval(()=>void sync(),5000);
  return()=>{alive.current=false;app.remove();net.remove();clearInterval(timer);};
 },[]);
 async function permissions(){try{const fg=await Location.requestForegroundPermissionsAsync();if(!fg.granted)throw new Error('Cho phép quyền vị trí.');const bg=await Location.requestBackgroundPermissionsAsync();if(!bg.granted)throw new Error('Cho phép vị trí khi chạy nền.');setError('');await sync();}catch(e){setError(e instanceof Error?e.message:'Không thể cấp quyền.');}}
 return <SafeAreaProvider><SafeAreaView style={styles.page}><ScrollView contentContainerStyle={styles.content}>
  <Text style={styles.title}>FBus GPS</Text>
  <View style={styles.card}><Text style={styles.heading}>{!peer?.paired?'Chưa kết nối tài xế':state?.running?'Đang gửi vị trí':state?.session?.closed?'Đang đồng bộ cuối chuyến':'Đang chờ chuyến'}</Text>
  {state?.session&&!state.session.closed?<><Text>{state.session.routeName}</Text><Text>{state.session.vehicle}</Text></>:null}
  {state?.queued?<Text>Chờ gửi: {state.queued}</Text>:null}{state?.lastSent?<Text>Gửi gần nhất: {new Date(state.lastSent).toLocaleTimeString('vi-VN')}</Text>:null}</View>
  {!peer?.paired?<Text>Mở FBus Driver trên điện thoại này để kết nối.</Text>:(!peer.tripId||(!state?.running&&!!error))?<Button title="Cấp quyền vị trí" onPress={()=>void permissions()}/>:null}
  {busy?<ActivityIndicator/>:null}{error||state?.error?<><Text style={styles.error}>{error||state?.error}</Text><Button title="Thử lại" onPress={()=>void sync()}/><Button title="Cài đặt quyền ứng dụng" onPress={()=>void Linking.openSettings()}/></>:null}
 </ScrollView></SafeAreaView></SafeAreaProvider>;
}
function Button({title,onPress}:{title:string;onPress:()=>void}){return <TouchableOpacity accessibilityRole="button" onPress={onPress} style={styles.button}><Text style={{color:'#fff',fontWeight:'700',textAlign:'center'}}>{title}</Text></TouchableOpacity>}
const styles=StyleSheet.create({page:{flex:1,backgroundColor:'#f4f7f5'},content:{padding:24,gap:18},title:{fontSize:30,fontWeight:'800',color:'#155b4c'},heading:{fontSize:20,fontWeight:'700',color:'#142d26'},card:{padding:20,borderRadius:14,backgroundColor:'#fff',gap:12},button:{backgroundColor:'#176b58',padding:16,borderRadius:10},error:{color:'#a12424'}});
