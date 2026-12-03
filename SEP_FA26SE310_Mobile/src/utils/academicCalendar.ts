import type {Semester} from '../types/semester';
export interface SchoolSlot {slot:number;label:string;startsAt:string;endsAt:string;lessonSlots:number[]}
export interface SchoolDay {date:string;week:number;phase:string;slots:SchoolSlot[]}
export function schoolSlots(semester:Semester|undefined,date:string):{slot:number;label:string}[] {
 if(!semester||date<semester.startDate||date>semester.endDate)return [];
 const week=Math.floor((Date.parse(date+'T00:00:00Z')-Date.parse(semester.startDate+'T00:00:00Z'))/604800000)+1;
 const phase=semester.calendarPeriods?semester.calendarPeriods.find(p=>date>=p.startDate&&date<=p.endDate)?.phase:week<=12?'FIRST_12_WEEKS':'PAIRED_SLOTS';
 if(!phase)return [];
 return phase==='FIRST_12_WEEKS'?[1,2,3,4].map(slot=>({slot,label:'Slot '+slot})):[{slot:1,label:'Slot 1–2'},{slot:2,label:'Slot 3–4'},{slot:3,label:'Slot 5–6'}];
}
