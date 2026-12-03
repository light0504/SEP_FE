import type { CalendarPeriod, Semester } from '../context/SemesterContext'
export type AcademicPhase='FIRST_12_WEEKS'|'PAIRED_SLOTS'
export interface SchoolSlot { slot:number;label:string;startsAt:string;endsAt:string;lessonSlots:number[];departureTime?:string|null;arrivalTime?:string|null }
export interface SchoolDay { date:string;week:number;phase:'FIRST_12_WEEKS'|'PAIRED_SLOTS'|'OUTSIDE_SEMESTER';slots:SchoolSlot[] }
export interface AcademicSettings { semesterId:number|null;arrivalBufferMinutes:number;firstTwelveWeeks:SchoolSlot[];pairedSlots:SchoolSlot[];calendarPeriods:CalendarPeriod[] }
export interface SlotTiming {phase:AcademicPhase;departureTime:string;arrivalTime:string}
export interface TripTiming { date:string;week:number;phase:string;slot:number;slotLabel:string;classStartsAt:string;classEndsAt:string;departureAt:string;arrivalAt:string;travelMinutes:number;arrivalBufferMinutes:number }
export function schoolWeek(semester:Pick<Semester,'startDate'>,date:string) {
  return Math.floor((Date.parse(date+'T00:00:00Z')-Date.parse(semester.startDate+'T00:00:00Z'))/604800000)+1
}
export const phaseLabel=(phase:AcademicPhase)=>phase==='FIRST_12_WEEKS'?'Lịch 4 slot':'Lịch Block 5'
export function schoolPhase(semester:Semester|null,date:string):AcademicPhase|null {
  if(!semester||date<semester.startDate||date>semester.endDate)return null
  if(semester.calendarPeriods)return semester.calendarPeriods.find(p=>date>=p.startDate&&date<=p.endDate)?.phase??null
  return schoolWeek(semester,date)<=12?'FIRST_12_WEEKS':'PAIRED_SLOTS'
}
export function slotOptions(semester:Semester|null,date:string):{slot:number;label:string}[] {
  const phase=schoolPhase(semester,date)
  if(!phase)return []
  return phase==='FIRST_12_WEEKS'?[1,2,3,4].map(slot=>({slot,label:'Slot '+slot})):[{slot:1,label:'Slot 1–2'},{slot:2,label:'Slot 3–4'},{slot:3,label:'Slot 5–6'}]
}
