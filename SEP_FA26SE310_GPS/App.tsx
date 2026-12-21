import React,{useEffect,useRef,useState} from 'react';
import {ActivityIndicator,Alert,AppState,Linking,ScrollView,StyleSheet,Text,TextInput,TouchableOpacity,View} from 'react-native';
import {SafeAreaProvider,SafeAreaView} from 'react-native-safe-area-context';
import {CameraView,useCameraPermissions} from 'expo-camera';
import * as Network from 'expo-network';
import {flush,pair,restore,start,status,stop} from './src/tracking';
import {activationCode} from './src/protocol';
type State=Awaited<ReturnType<typeof status>>;
function message(e:unknown){const text=e instanceof Error?e.message:'';return /[À-ỹ]/u.test(text)?text:'Không thể thực hiện. Kiểm tra quyền vị trí và bản build FBus GPS.';}
export default function App(){
 const [code,setCode]=useState(''),[state,setState]=useState<State|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[scanning,setScanning]=useState(false);
 const [permission,requestCamera]=useCameraPermissions();const active=useRef(true),locked=useRef(false),polling=useRef(false),scanOnce=useRef(false);
 async function refresh(){try{const s=await status();if(active.current)setState(s);}catch(e){if(active.current)setError(message(e));}}
 async function action(fn:()=>Promise<unknown>){if(locked.current)return;locked.current=true;if(active.current){setBusy(true);setError('');}try{await fn();}catch(e){if(active.current)setError(message(e));}finally{await refresh();locked.current=false;if(active.current)setBusy(false);}}
 useEffect(()=>{
  active.current=true;void action(restore);
  function link(url:string){const v=activationCode(url);if(v&&active.current){setCode(v);setScanning(false);}}
  void Linking.getInitialURL().then(url=>{if(url)link(url);}).catch(()=>undefined);
  const links=Linking.addEventListener('url',e=>link(e.url));
  async function tick(force=false){if(polling.current||locked.current||AppState.currentState!=='active')return;polling.current=true;try{await flush(force);}catch(e){if(active.current)setError(message(e));}finally{await refresh();polling.current=false;}}
  const app=AppState.addEventListener('change',s=>{if(s==='active')void tick(true);});
  const network=Network.addNetworkStateListener(s=>{if(s.isConnected)void tick(true);});
  const timer=setInterval(()=>void tick(),15000);
  return()=>{active.current=false;links.remove();app.remove();network.remove();clearInterval(timer);};
 },[]);
 async function scan(){if(locked.current)return;const p=permission?.granted?permission:await requestCamera();if(!p.granted){setError('Cần quyền camera để quét mã kết nối.');return;}scanOnce.current=false;setError('');setScanning(true);}
 const last=state?.lastSent?new Date(state.lastSent).toLocaleTimeString('vi-VN'):'—';
 return <SafeAreaProvider><SafeAreaView style={styles.page}>{scanning?<View style={{flex:1,padding:20,gap:16}}><Text style={styles.heading}>Quét mã kết nối</Text><CameraView style={{flex:1,borderRadius:16}} facing="back" barcodeScannerSettings={{barcodeTypes:['qr']}} onBarcodeScanned={e=>{if(scanOnce.current)return;const v=activationCode(e.data);if(!v){setError('Mã QR không phải mã kết nối GPS.');return;}scanOnce.current=true;setCode(v);setScanning(false);}}/>{error?<Text style={styles.error}>{error}</Text>:null}<Button title="Quay lại" disabled={false} onPress={()=>setScanning(false)}/></View>:<ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
 <Text style={styles.title}>FBus GPS</Text>
 {!state?<ActivityIndicator/>:state.session?<><View style={styles.card}><Text style={styles.heading}>{state.session.routeName||'Chuyến đang theo dõi'}</Text>{state.session.vehicle?<Text style={styles.body}>{state.session.vehicle}</Text>:null}<Text style={[styles.badge,{color:state.running?'#176b58':'#775b20'}]}>{state.session.closed?'Đang đồng bộ cuối chuyến':state.running?'Đang gửi vị trí':'GPS chưa bật'}</Text><Text style={styles.body}>Chờ gửi: {state.queued}</Text><Text style={styles.body}>Gửi gần nhất: {last}</Text></View>
 {!state.running&&!state.session.closed?<Button title="Bắt đầu gửi GPS" disabled={busy} onPress={()=>void action(start)}/>:null}
 <Button title="Gửi lại" disabled={busy} onPress={()=>void action(()=>flush(true))}/>
 <Button title="Dừng GPS" secondary disabled={busy||!!state.session.closed} onPress={()=>Alert.alert('Dừng gửi vị trí?',undefined,[{text:'Hủy',style:'cancel'},{text:'Dừng',onPress:()=>void action(stop)}])}/>
 <Button title="Quay lại app tài xế" secondary disabled={busy} onPress={()=>void Linking.openURL('fbus-driver://').catch(()=>setError('Không mở được app tài xế.'))}/>
 </>:<><Text style={styles.heading}>Kết nối chuyến xe</Text><Button title="Quét mã QR" disabled={busy} onPress={()=>void scan()}/><TextInput accessibilityLabel="Mã kết nối GPS" value={code} onChangeText={setCode} autoCapitalize="none" autoCorrect={false} placeholder="Mã kết nối" style={styles.input}/><Button title="Kết nối" disabled={busy||!activationCode(code)} onPress={()=>void action(async()=>{await pair(code);setCode('');})}/></>}
 {busy?<ActivityIndicator/>:null}{error||state?.error?<Text accessibilityRole="alert" style={styles.error}>{error||state?.error}</Text>:null}
 <Button title="Cài đặt quyền ứng dụng" secondary disabled={busy} onPress={()=>void Linking.openSettings().catch(()=>setError('Không mở được cài đặt.'))}/>
 </ScrollView>}</SafeAreaView></SafeAreaProvider>;
}
function Button({title,disabled,onPress,secondary=false}:{title:string;disabled:boolean;onPress:()=>void;secondary?:boolean}){return <TouchableOpacity disabled={disabled} onPress={onPress} accessibilityRole="button" accessibilityState={{disabled}} style={[styles.button,secondary&&styles.secondary,disabled&&{opacity:.5}]}><Text style={[styles.buttonText,secondary&&{color:'#176b58'}]}>{title}</Text></TouchableOpacity>;}
const styles=StyleSheet.create({page:{flex:1,backgroundColor:'#f4f7f5'},content:{padding:24,gap:18},title:{fontSize:30,fontWeight:'800',color:'#155b4c'},heading:{fontSize:20,fontWeight:'700',color:'#142d26'},body:{fontSize:15,color:'#263f36'},badge:{fontSize:16,fontWeight:'700'},card:{padding:20,borderRadius:14,backgroundColor:'#fff',gap:12},input:{backgroundColor:'#fff',borderWidth:1,borderColor:'#bccbc6',borderRadius:10,padding:14},button:{backgroundColor:'#176b58',padding:16,borderRadius:10},secondary:{backgroundColor:'#fff',borderColor:'#a5bcb2',borderWidth:1},buttonText:{color:'#fff',fontWeight:'700',textAlign:'center'},error:{color:'#a12424'}});
