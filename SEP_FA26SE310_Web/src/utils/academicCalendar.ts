import type { Semester } from '../context/SemesterContext'
export interface SchoolSlot { slot:number;label:string;startsAt:string;endsAt:string;lessonSlots:number[] }
export interface SchoolDay { date:string;week:number;phase:'FIRST_12_WEEKS'|'PAIRED_SLOTS'|'OUTSIDE_SEMESTER';slots:SchoolSlot[] }
export interface AcademicSettings { arrivalBufferMinutes:number;firstTwelveWeeks:SchoolSlot[];pairedSlots:SchoolSlot[] }
export interface TripTiming { date:string;week:number;phase:string;slot:number;slotLabel:string;classStartsAt:string;classEndsAt:string;departureAt:string;arrivalAt:string;travelMinutes:number;arrivalBufferMinutes:number }
export function schoolWeek(semester:Pick<Semester,'startDate'>,date:string) {
  return Math.floor((Date.parse(date+'T00:00:00Z')-Date.parse(semester.startDate+'T00:00:00Z'))/604800000)+1
}
export function slotOptions(semester:Semester|null,date:string):{slot:number;label:string}[] {
  if(!semester||date<semester.startDate||date>semester.endDate)return []
  return schoolWeek(semester,date)<=12?[1,2,3,4].map(slot=>({slot,label:'Slot '+slot})):[{slot:1,label:'Slot 1–2'},{slot:2,label:'Slot 3–4'},{slot:3,label:'Slot 5–6'}]
}
