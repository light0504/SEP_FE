import {NativeModules, Platform} from 'react-native';
import type {AuthenticatedPut} from './apiClient';
export interface CompanionState {paired:boolean; tripId:string|null; running:boolean}
function bridge() {
 const module = NativeModules.FBusCompanion;
 if (Platform.OS !== 'android' || !module) throw new Error('Cần cài bản Android mới của FBus Driver và FBus GPS.');
 return module;
}
export async function gpsState(): Promise<CompanionState> {return bridge().state();}
export async function connectGps(): Promise<void> {await bridge().connect(true);}
export async function startTripGps(tripId:number, apiPost:AuthenticatedPut):Promise<void> {
 const state=await gpsState();
 if (!state.paired) await bridge().connect(false);
 if (state.running && state.tripId===String(tripId)) return;
 const activation=await apiPost<{code:string}>('/staff/trips/'+tripId+'/tracking/activation',{});
 await bridge().start(String(tripId),activation.code);
}
export async function stopTripGps(tripId:number):Promise<void> {await bridge().stop(String(tripId));}
