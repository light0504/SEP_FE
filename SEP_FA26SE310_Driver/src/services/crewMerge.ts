export function mergeCrewData<T>(current:T|null, update:T):T {
 const patch=update as unknown as {patch?:boolean;trip?:object;passengers?:{bookingId:number}[]};
 if(!current||!patch.patch)return update;
 const old=current as unknown as {trip:object;passengers:{bookingId:number}[]};
 const passengers=patch.passengers?old.passengers.map(p=>({...p,...patch.passengers!.find(v=>v.bookingId===p.bookingId)})).concat(patch.passengers.filter(p=>!old.passengers.some(v=>v.bookingId===p.bookingId))):old.passengers;
 return {...current,...update,trip:{...old.trip,...patch.trip},passengers} as T;
}
